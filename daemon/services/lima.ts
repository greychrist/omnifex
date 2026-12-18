import * as fs from 'node:fs';
import * as path from 'node:path';

import { execFileOnPath } from './util/spawn';
import { parseCgroupFileCache, parseDockerStats, type DockerContainerStats } from './lima-stats';
import {
  aboutFromLabels,
  groupProcesses,
  parseDockerTop,
  parseOsRelease,
  startCommand,
  type ContainerInsight,
} from './container-inspect';

export type { ContainerInsight } from './container-inspect';
export type { DockerContainerStats } from './lima-stats';

export interface LimaVm {
  name: string;
  status: string;
  arch: string;
  cpus: number;
  memoryBytes: number;
  diskBytes: number;
  dir: string;
}

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  ports: string;
}

export interface LimaExecResult {
  stdout: string;
  stderr: string;
  code: number;
}

export interface LimaExecOptions {
  timeoutMs?: number;
}

export interface StartedVmStore {
  load(): string[];
  save(names: string[]): void;
}

export function createFileStartedVmStore(file: string): StartedVmStore {
  return {
    load() {
      try {
        const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
        return Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string') : [];
      } catch {
        return [];
      }
    },
    save(names) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify(names)}\n`, 'utf8');
    },
  };
}


export interface KeepVmsOnce {
  set(): void;
  consume(): boolean;
}

export function createKeepVmsOnce(file: string): KeepVmsOnce {
  return {
    set() {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '', 'utf8');
    },
    consume() {
      try {
        fs.rmSync(file);
        return true;
      } catch {
        return false;
      }
    },
  };
}

export interface LimaDeps {
  execLimactl?: (args: string[], opts?: LimaExecOptions) => Promise<LimaExecResult>;
  startedStore?: StartedVmStore;
}

export interface LimaService {
  isInstalled(): Promise<boolean>;
  listVms(): Promise<LimaVm[]>;
  listContainers(vmName: string): Promise<DockerContainer[]>;
  containerStats(vmName: string): Promise<DockerContainerStats[]>;
  startVm(vmName: string): Promise<void>;
  stopVm(vmName: string): Promise<void>;
  startContainer(vmName: string, containerId: string): Promise<void>;
  stopContainer(vmName: string, containerId: string): Promise<void>;
  inspectContainer(vmName: string, containerId: string): Promise<ContainerInsight>;
  stopStartedVms(): Promise<void>;
  runningStartedVms(): Promise<string[]>;
}

const DEFAULT_TIMEOUT_MS = 8000;
const STATS_TIMEOUT_MS = 15000;
const CONTAINER_STATS_SCRIPT = [
  "docker stats --no-stream --format '{{json .}}' || exit 1",
  'for f in /sys/fs/cgroup/system.slice/docker-*.scope/memory.stat /sys/fs/cgroup/docker/*/memory.stat; do',
  '  [ -r "$f" ] && echo "== $f" && grep "^file " "$f"',
  'done',
  'exit 0',
].join('\n');
const LIFECYCLE_TIMEOUT_MS = 5 * 60 * 1000;
const DEFAULT_MAX_BUFFER = 16 * 1024 * 1024;

const STANDARD_LIMACTL_DIRS = ['/opt/homebrew/bin', '/usr/local/bin'];

/** The app spawns the `lima-started` CLI with launchd's PATH, which has no Homebrew directory. */
export function limactlSearchPath(pathEnv: string | undefined): string {
  const dirs = (pathEnv ?? '').split(path.delimiter).filter(Boolean);
  return [...dirs, ...STANDARD_LIMACTL_DIRS.filter((dir) => !dirs.includes(dir))].join(path.delimiter);
}

export function defaultExecLimactl(args: string[], opts: LimaExecOptions = {}): Promise<LimaExecResult> {
  return new Promise((resolve, reject) => {
    // Resolved, never bare: polled every few seconds (see util/spawn.ts).
    execFileOnPath(
      'limactl',
      args,
      {
        timeout: opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        maxBuffer: DEFAULT_MAX_BUFFER,
        windowsHide: true,
        env: { ...process.env, PATH: limactlSearchPath(process.env.PATH) },
      },
      (err, stdout, stderr) => {
        if (err) {
          // ENOENT and timeouts reject, so callers can tell "not installed" from "ran but failed".
          const errno = err.code;
          if (errno === 'ENOENT' || errno === 'ETIMEDOUT') {
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- rejection reason is a structured non-Error object by API contract.
            reject(err);
            return;
          }
          resolve({
            stdout: String(stdout ?? ''),
            stderr: String(stderr ?? ''),
            code: typeof (err as { code?: number }).code === 'number' ? (err as { code: number }).code : 1,
          });
          return;
        }
        resolve({ stdout: String(stdout), stderr: String(stderr), code: 0 });
      },
    );
  });
}

interface RawLimaVmJson {
  name?: string;
  status?: string;
  arch?: string;
  cpus?: number;
  memory?: number;
  disk?: number;
  dir?: string;
}

interface RawDockerPsJson {
  ID?: string;
  Names?: string;
  Image?: string;
  State?: string;
  Status?: string;
  Ports?: string;
}

interface RawContainerInspect {
  Image?: string;
  State?: { Running?: boolean };
  Config?: { Entrypoint?: string[] | null; Cmd?: string[] | null };
}

interface RawImageInspect {
  Created?: string;
  Os?: string;
  Architecture?: string;
  Variant?: string;
  Config?: { Labels?: Record<string, string> | null };
}

function parseNdjson<T>(stdout: string): T[] {
  const out: T[] = [];
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      out.push(JSON.parse(trimmed) as T);
    } catch {
      // Skip it: limactl/docker can interleave warnings on stdout.
    }
  }
  return out;
}

export function createLimaService(deps: LimaDeps = {}): LimaService {
  const exec = deps.execLimactl ?? defaultExecLimactl;
  const store = deps.startedStore ?? null;

  function remember(name: string): void {
    if (!store) return;
    const names = store.load();
    if (!names.includes(name)) store.save([...names, name]);
  }

  function forget(names: string[]): void {
    if (!store || names.length === 0) return;
    store.save(store.load().filter((n) => !names.includes(n)));
  }

  async function isInstalled(): Promise<boolean> {
    try {
      const result = await exec(['--version']);
      return result.code === 0;
    } catch {
      return false;
    }
  }

  async function listVms(): Promise<LimaVm[]> {
    return (await tryListVms()) ?? [];
  }

  async function tryListVms(): Promise<LimaVm[] | null> {
    let result: LimaExecResult;
    try {
      result = await exec(['list', '--json']);
    } catch {
      return null;
    }
    if (result.code !== 0) return null;

    const raw = parseNdjson<RawLimaVmJson>(result.stdout);
    return raw
      .filter((v): v is RawLimaVmJson & { name: string } => typeof v.name === 'string' && v.name.length > 0)
      .map((v) => ({
        name: v.name,
        status: v.status ?? 'Unknown',
        arch: v.arch ?? '',
        cpus: typeof v.cpus === 'number' ? v.cpus : 0,
        memoryBytes: typeof v.memory === 'number' ? v.memory : 0,
        diskBytes: typeof v.disk === 'number' ? v.disk : 0,
        dir: v.dir ?? '',
      }));
  }

  async function listContainers(vmName: string): Promise<DockerContainer[]> {
    let result: LimaExecResult;
    try {
      result = await exec(['shell', vmName, '--', 'docker', 'ps', '-a', '--format={{json .}}']);
    } catch {
      return [];
    }
    if (result.code !== 0) return [];

    const raw = parseNdjson<RawDockerPsJson>(result.stdout);
    return raw
      .filter((c): c is RawDockerPsJson & { ID: string } => typeof c.ID === 'string' && c.ID.length > 0)
      .map((c) => ({
        id: c.ID,
        name: c.Names ?? '',
        image: c.Image ?? '',
        state: c.State ?? '',
        status: c.Status ?? '',
        ports: c.Ports ?? '',
      }));
  }

  async function containerStats(vmName: string): Promise<DockerContainerStats[]> {
    try {
      const result = await exec(['shell', vmName, '--', 'sh', '-c', CONTAINER_STATS_SCRIPT], { timeoutMs: STATS_TIMEOUT_MS });
      if (result.code !== 0) return [];
      const cache = parseCgroupFileCache(result.stdout);
      return parseDockerStats(result.stdout).map((s) => {
        const hit = [...cache].find(([full]) => full.startsWith(s.id));
        return hit ? { ...s, cacheBytes: hit[1] } : s;
      });
    } catch {
      return [];
    }
  }

  async function startVm(vmName: string): Promise<void> {
    const result = await exec(['start', vmName], { timeoutMs: LIFECYCLE_TIMEOUT_MS });
    if (result.code !== 0) {
      const msg = result.stderr.trim() || result.stdout.trim() || `limactl start exited with code ${result.code}`;
      throw new Error(msg);
    }
    remember(vmName);
  }

  async function stopVm(vmName: string): Promise<void> {
    const result = await exec(['stop', vmName], { timeoutMs: LIFECYCLE_TIMEOUT_MS });
    if (result.code !== 0) {
      const msg = result.stderr.trim() || result.stdout.trim() || `limactl stop exited with code ${result.code}`;
      throw new Error(msg);
    }
    forget([vmName]);
  }

  async function runningStartedVms(): Promise<string[]> {
    const started = store?.load() ?? [];
    if (started.length === 0) return [];
    const vms = await tryListVms();
    // Unknown is not stopped: answering none would let quit stop them without asking.
    if (!vms) return started;
    const running = new Set(vms.filter((vm) => vm.status === 'Running').map((vm) => vm.name));
    return started.filter((name) => running.has(name));
  }

  async function stopStartedVms(): Promise<void> {
    const started = store?.load() ?? [];
    if (started.length === 0) return;
    const vms = await tryListVms();
    // An empty listing from a failed limactl is not evidence the VMs stopped.
    if (!vms) return;
    const running = new Set(vms.filter((vm) => vm.status === 'Running').map((vm) => vm.name));
    const notRunning = started.filter((name) => !running.has(name));
    await Promise.allSettled(started.filter((name) => running.has(name)).map((name) => stopVm(name)));
    forget(notRunning);
  }

  async function startContainer(vmName: string, containerId: string): Promise<void> {
    const result = await exec(['shell', vmName, '--', 'docker', 'start', containerId]);
    if (result.code !== 0) {
      const msg = result.stderr.trim() || result.stdout.trim() || `docker start exited with code ${result.code}`;
      throw new Error(msg);
    }
  }

  async function stopContainer(vmName: string, containerId: string): Promise<void> {
    const result = await exec(['shell', vmName, '--', 'docker', 'stop', containerId]);
    if (result.code !== 0) {
      const msg = result.stderr.trim() || result.stdout.trim() || `docker stop exited with code ${result.code}`;
      throw new Error(msg);
    }
  }

  async function docker(vmName: string, args: string[]): Promise<LimaExecResult | null> {
    try {
      return await exec(['shell', vmName, '--', 'docker', ...args]);
    } catch {
      return null;
    }
  }

  async function inspectImage(vmName: string, imageId: string | undefined): Promise<RawImageInspect | null> {
    if (!imageId) return null;
    const result = await docker(vmName, ['image', 'inspect', '--format={{json .}}', imageId]);
    if (result?.code !== 0) return null;
    return parseNdjson<RawImageInspect>(result.stdout)[0] ?? null;
  }

  async function inspectContainer(vmName: string, containerId: string): Promise<ContainerInsight> {
    const result = await exec(['shell', vmName, '--', 'docker', 'inspect', '--format={{json .}}', containerId]);
    const container = result.code === 0 ? parseNdjson<RawContainerInspect>(result.stdout)[0] : undefined;
    if (!container) {
      throw new Error(result.stderr.trim() || result.stdout.trim() || `docker inspect exited with code ${result.code}`);
    }
    const running = container.State?.Running === true;
    const [image, top, osRelease] = await Promise.all([
      inspectImage(vmName, container.Image),
      running ? docker(vmName, ['top', containerId, '-o', 'pid,args']) : null,
      running ? docker(vmName, ['exec', containerId, 'cat', '/etc/os-release']) : null,
    ]);
    const os = osRelease?.code === 0 ? parseOsRelease(osRelease.stdout) : null;
    const platform = image?.Os && image.Architecture
      ? [image.Os, image.Architecture, image.Variant].filter(Boolean).join('/')
      : null;
    return {
      running,
      about: aboutFromLabels(image?.Config?.Labels),
      platform,
      built: image?.Created ?? null,
      starts: startCommand(container.Config?.Entrypoint, container.Config?.Cmd),
      os,
      osUnavailable: os ? null : running ? 'unreadable' : 'not-running',
      processes: running && top?.code === 0 ? groupProcesses(parseDockerTop(top.stdout)) : null,
    };
  }

  return {
    isInstalled,
    listVms,
    listContainers,
    containerStats,
    startVm,
    stopVm,
    startContainer,
    stopContainer,
    inspectContainer,
    stopStartedVms,
    runningStartedVms,
  };
}

// Under `stop`'s 5s, which the app waits out on quit.
const INSTANCE_SHUTDOWN_MS = 4000;

export interface InstanceLima {
  service: LimaService;
  keepVmsOnce: KeepVmsOnce;
  shutdown(budgetMs?: number): Promise<void>;
}

export function createInstanceLima(stateDir: string, deps: Pick<LimaDeps, 'execLimactl'> = {}): InstanceLima {
  const service = createLimaService({ ...deps, startedStore: createFileStartedVmStore(path.join(stateDir, 'lima-started.json')) });
  const keepVmsOnce = createKeepVmsOnce(path.join(stateDir, 'lima-keep-once'));
  return {
    service,
    keepVmsOnce,
    async shutdown(budgetMs = INSTANCE_SHUTDOWN_MS) {
      if (keepVmsOnce.consume()) return;
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([service.stopStartedVms(), new Promise((resolve) => (timer = setTimeout(resolve, budgetMs)))]);
      clearTimeout(timer);
    },
  };
}
