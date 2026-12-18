import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { LimaExecOptions, LimaExecResult } from './lima';

export interface GuestMemory {
  totalBytes: number;
  usedBytes: number;
  cacheBytes: number;
  freeBytes: number;
}

export interface LimaVmStats {
  name: string;
  hostPid: number | null;
  hostFootprintBytes: number | null;
  cpuPercent: number | null;
  cpuAvgPercent: number | null;
  guest: GuestMemory | null;
}

export type LimaIssueKind = 'host-memory' | 'guest-memory' | 'cpu';

export interface LimaIssue {
  vm: string;
  kind: LimaIssueKind;
  severity: 'warning' | 'critical';
  message: string;
}

export interface LimaStatsSnapshot {
  sampledAt: number;
  hostMemoryBytes: number;
  vms: LimaVmStats[];
  issues: LimaIssue[];
}

export interface DockerContainerStats {
  id: string;
  name: string;
  cpuPercent: number | null;
  memUsedBytes: number | null;
  memLimitBytes: number | null;
  memPercent: number | null;
  cacheBytes: number | null;
}

export const HOST_SHARE_WARNING = 0.25;
export const HOST_SHARE_CRITICAL = 0.5;
export const GUEST_USED_WARNING = 0.9;
export const GUEST_USED_CRITICAL = 0.97;
export const CPU_SUSTAINED_PERCENT = 90;
export const CPU_WINDOW_MS = 10 * 60 * 1000;

const VZ_PROCESS = 'com.apple.Virtualization.VirtualMachine';
const GIB = 1024 ** 3;

export function parseCpuTime(raw: string): number | null {
  const m = /^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(raw.trim());
  if (!m) return null;
  const [, days, hours, minutes, seconds] = m;
  return Number(days ?? 0) * 86400 + Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export interface PsRow {
  pid: number;
  ppid: number;
  cpuSeconds: number;
  comm: string;
}

export function parsePs(stdout: string): PsRow[] {
  const rows: PsRow[] = [];
  for (const line of stdout.split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const cpuSeconds = parseCpuTime(m[3]);
    if (cpuSeconds === null) continue;
    rows.push({ pid: Number(m[1]), ppid: Number(m[2]), cpuSeconds, comm: m[4] });
  }
  return rows;
}

export function parseFootprint(stdout: string): Map<number, number> {
  const out = new Map<number, number>();
  for (const m of stdout.matchAll(/\[(\d+)\]: \S+\s+Footprint: (\d+) B/g)) {
    out.set(Number(m[1]), Number(m[2]));
  }
  return out;
}

export function parseLsofLimaOwners(stdout: string, limaHome: string): Map<number, string> {
  const prefix = limaHome.replace(/\/+$/, '') + '/';
  const out = new Map<number, string>();
  let pid: number | null = null;
  for (const line of stdout.split('\n')) {
    if (line.startsWith('p')) {
      pid = Number(line.slice(1));
    } else if (line.startsWith('n') && pid !== null && !out.has(pid)) {
      const file = line.slice(1);
      if (!file.startsWith(prefix)) continue;
      const name = file.slice(prefix.length).split('/')[0];
      if (name) out.set(pid, name);
    }
  }
  return out;
}

export function parseMeminfo(stdout: string): GuestMemory | null {
  const kb = new Map<string, number>();
  for (const m of stdout.matchAll(/^(\w+):\s+(\d+) kB$/gm)) kb.set(m[1], Number(m[2]) * 1024);
  const total = kb.get('MemTotal');
  const available = kb.get('MemAvailable');
  if (total === undefined || available === undefined) return null;
  return {
    totalBytes: total,
    usedBytes: total - available,
    cacheBytes: (kb.get('Buffers') ?? 0) + (kb.get('Cached') ?? 0),
    freeBytes: kb.get('MemFree') ?? 0,
  };
}

const DOCKER_UNITS: Record<string, number> = {
  b: 1,
  kib: 1024, mib: 1024 ** 2, gib: 1024 ** 3, tib: 1024 ** 4,
  kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12,
};

export function parseDockerSize(raw: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s*$/.exec(raw);
  if (!m) return null;
  const unit = DOCKER_UNITS[m[2].toLowerCase()];
  return unit === undefined ? null : Number(m[1]) * unit;
}

function parsePercent(raw: string | undefined): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)%\s*$/.exec(raw ?? '');
  return m ? Number(m[1]) : null;
}

interface RawDockerStats {
  ID?: string;
  Name?: string;
  CPUPerc?: string;
  MemUsage?: string;
  MemPerc?: string;
}

export function parseDockerStats(stdout: string): DockerContainerStats[] {
  const out: DockerContainerStats[] = [];
  for (const line of stdout.split('\n')) {
    let raw: RawDockerStats;
    try {
      raw = JSON.parse(line) as RawDockerStats;
    } catch {
      continue;
    }
    if (typeof raw.ID !== 'string') continue;
    const [used, limit] = (raw.MemUsage ?? '').split('/');
    out.push({
      id: raw.ID,
      name: raw.Name ?? '',
      cpuPercent: parsePercent(raw.CPUPerc),
      memUsedBytes: parseDockerSize(used ?? ''),
      memLimitBytes: parseDockerSize(limit ?? ''),
      memPercent: parsePercent(raw.MemPerc),
      cacheBytes: null,
    });
  }
  return out;
}

export function parseCgroupFileCache(stdout: string): Map<string, number> {
  const out = new Map<string, number>();
  let id: string | null = null;
  for (const line of stdout.split('\n')) {
    if (line.startsWith('== ')) {
      id = /\/(?:docker-([0-9a-f]{64})\.scope|docker\/([0-9a-f]{64}))\/memory\.stat$/.exec(line)?.slice(1).find(Boolean) ?? null;
      continue;
    }
    const m = /^file (\d+)$/.exec(line);
    if (m && id) out.set(id, Number(m[1]));
  }
  return out;
}

function gib(bytes: number): string {
  const n = bytes / GIB;
  return `${n.toFixed(n >= 10 ? 0 : 1)} GiB`;
}

export function evaluateIssues(vms: LimaVmStats[], hostMemoryBytes: number): LimaIssue[] {
  const issues: LimaIssue[] = [];
  for (const v of vms) {
    if (v.hostFootprintBytes !== null && hostMemoryBytes > 0) {
      const share = v.hostFootprintBytes / hostMemoryBytes;
      if (share >= HOST_SHARE_WARNING) {
        const using = v.guest ? `; its programs use ${gib(v.guest.usedBytes)}` : '';
        issues.push({
          vm: v.name,
          kind: 'host-memory',
          severity: share >= HOST_SHARE_CRITICAL ? 'critical' : 'warning',
          message: `${v.name} holds ${gib(v.hostFootprintBytes)} of the Mac's ${gib(hostMemoryBytes)}${using}`,
        });
      }
    }
    if (v.guest && v.guest.totalBytes > 0) {
      const used = v.guest.usedBytes / v.guest.totalBytes;
      if (used >= GUEST_USED_WARNING) {
        issues.push({
          vm: v.name,
          kind: 'guest-memory',
          severity: used >= GUEST_USED_CRITICAL ? 'critical' : 'warning',
          message: `${v.name} is using ${Math.round(used * 100)}% of its ${gib(v.guest.totalBytes)}`,
        });
      }
    }
    if (v.cpuAvgPercent !== null && v.cpuAvgPercent >= CPU_SUSTAINED_PERCENT) {
      issues.push({
        vm: v.name,
        kind: 'cpu',
        severity: 'warning',
        message: `${v.name} has averaged ${Math.round(v.cpuAvgPercent)}% CPU for ${CPU_WINDOW_MS / 60000} min`,
      });
    }
  }
  return issues;
}

export interface RunningVm {
  name: string;
  haPid: number;
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

export function listRunningVms(limaHome: string, alive: (pid: number) => boolean = processAlive): RunningVm[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(limaHome, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: RunningVm[] = [];
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('_')) continue;
    let haPid: number;
    try {
      haPid = Number(fs.readFileSync(path.join(limaHome, e.name, 'ha.pid'), 'utf8').trim());
    } catch {
      continue;
    }
    if (Number.isInteger(haPid) && haPid > 0 && alive(haPid)) out.push({ name: e.name, haPid });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function defaultLimaHome(): string {
  return process.env.LIMA_HOME ?? path.join(os.homedir(), '.lima');
}

export function execAbsolute(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { encoding: 'utf8', timeout: 8000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
      if (err && !stdout) reject(new Error(err.message, { cause: err }));
      else resolve(stdout);
    });
  });
}

export interface LimaMonitorDeps {
  limaHome: string;
  hostMemoryBytes: number;
  /** Absolute binaries only: a bare name probes every PATH entry. */
  exec: (bin: string, args: string[]) => Promise<string>;
  execLimactl: (args: string[], opts?: LimaExecOptions) => Promise<LimaExecResult>;
  now?: () => number;
  listRunning?: () => RunningVm[];
}

export interface LimaMonitor {
  sample(): Promise<LimaStatsSnapshot>;
  latest(): LimaStatsSnapshot | null;
  onSnapshot(cb: (snap: LimaStatsSnapshot) => void): () => void;
}

interface CpuPoint {
  t: number;
  cpu: number;
}

export function createLimaMonitor(deps: LimaMonitorDeps): LimaMonitor {
  const now = deps.now ?? Date.now;
  const listRunning = deps.listRunning ?? (() => listRunningVms(deps.limaHome));
  const owners = new Map<number, string>();
  const history = new Map<string, { pid: number; points: CpuPoint[] }>();
  const listeners = new Set<(snap: LimaStatsSnapshot) => void>();
  let last: LimaStatsSnapshot | null = null;
  let inFlight: Promise<LimaStatsSnapshot> | null = null;

  async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
    try {
      return await p;
    } catch {
      return fallback;
    }
  }

  async function hostPids(running: RunningVm[], ps: PsRow[]): Promise<Map<string, PsRow>> {
    const live = new Set(ps.map((r) => r.pid));
    for (const pid of owners.keys()) if (!live.has(pid)) owners.delete(pid);

    const vz = ps.filter((r) => r.comm.endsWith(VZ_PROCESS));
    const unknown = vz.filter((r) => !owners.has(r.pid)).map((r) => r.pid);
    if (unknown.length > 0) {
      const lsof = await safe(deps.exec('/usr/sbin/lsof', ['-a', '-p', unknown.join(','), '-d', '0-999', '-Fpn']), '');
      for (const [pid, name] of parseLsofLimaOwners(lsof, deps.limaHome)) owners.set(pid, name);
    }

    const byPid = new Map(ps.map((r) => [r.pid, r]));
    const out = new Map<string, PsRow>();
    for (const vm of running) {
      const vzRow = [...owners].find(([, name]) => name === vm.name);
      const row = vzRow ? byPid.get(vzRow[0]) : ps.find((r) => r.ppid === vm.haPid && r.comm.includes('qemu-system'));
      if (row) out.set(vm.name, row);
    }
    return out;
  }

  function cpu(name: string, row: PsRow | undefined, t: number): { cpuPercent: number | null; cpuAvgPercent: number | null } {
    if (!row) {
      history.delete(name);
      return { cpuPercent: null, cpuAvgPercent: null };
    }
    let h = history.get(name);
    if (h?.pid !== row.pid) {
      h = { pid: row.pid, points: [] };
      history.set(name, h);
    }
    const prev = h.points.at(-1);
    h.points.push({ t, cpu: row.cpuSeconds });
    while (h.points.length > 1 && h.points[0].t < t - CPU_WINDOW_MS) h.points.shift();
    const rate = (from: CpuPoint | undefined): number | null =>
      from && t > from.t ? ((row.cpuSeconds - from.cpu) / ((t - from.t) / 1000)) * 100 : null;
    const first = h.points[0];
    return {
      cpuPercent: rate(prev),
      cpuAvgPercent: t - first.t >= CPU_WINDOW_MS / 2 ? rate(first) : null,
    };
  }

  async function guestMemory(name: string): Promise<GuestMemory | null> {
    const r = await safe(deps.execLimactl(['shell', name, '--', 'cat', '/proc/meminfo'], { timeoutMs: 8000 }), null);
    return r?.code === 0 ? parseMeminfo(r.stdout) : null;
  }

  async function run(): Promise<LimaStatsSnapshot> {
    const t = now();
    const running = listRunning();
    for (const name of history.keys()) if (!running.some((v) => v.name === name)) history.delete(name);

    let vms: LimaVmStats[] = [];
    if (running.length > 0) {
      const ps = parsePs(await safe(deps.exec('/bin/ps', ['-axo', 'pid=,ppid=,time=,comm=']), ''));
      const rows = await hostPids(running, ps);
      const pids = [...rows.values()].map((r) => r.pid);
      const [footprints, guests] = await Promise.all([
        pids.length > 0
          ? safe(deps.exec('/usr/bin/footprint', ['-f', 'bytes', '--noCategories', ...pids.flatMap((p) => ['-p', String(p)])]).then(parseFootprint), new Map<number, number>())
          : Promise.resolve(new Map<number, number>()),
        Promise.all(running.map((v) => guestMemory(v.name))),
      ]);
      vms = running.map((v, i) => {
        const row = rows.get(v.name);
        return {
          name: v.name,
          hostPid: row?.pid ?? null,
          hostFootprintBytes: row ? (footprints.get(row.pid) ?? null) : null,
          ...cpu(v.name, row, t),
          guest: guests[i],
        };
      });
    }

    const snap: LimaStatsSnapshot = {
      sampledAt: t,
      hostMemoryBytes: deps.hostMemoryBytes,
      vms,
      issues: evaluateIssues(vms, deps.hostMemoryBytes),
    };
    last = snap;
    for (const cb of listeners) cb(snap);
    return snap;
  }

  return {
    sample() {
      inFlight ??= run().finally(() => { inFlight = null; });
      return inFlight;
    },
    latest: () => last,
    onSnapshot(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
  };
}
