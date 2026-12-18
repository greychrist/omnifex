import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createLimaMonitor,
  evaluateIssues,
  listRunningVms,
  parseCgroupFileCache,
  parseCpuTime,
  parseDockerSize,
  parseDockerStats,
  parseFootprint,
  parseLsofLimaOwners,
  parseMeminfo,
  parsePs,
  type LimaVmStats,
} from '../services/lima-stats';

const GiB = 1024 ** 3;
const XPC = '/System/Library/Frameworks/Virtualization.framework/Versions/A/XPCServices/com.apple.Virtualization.VirtualMachine.xpc/Contents/MacOS/com.apple.Virtualization.VirtualMachine';

const PS_OUT = [
  `38011     1   0:53.07 /opt/homebrew/bin/limactl`,
  `38017     1 1465:15.80 ${XPC}`,
  `  501   400 0:01.00 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome`,
  `  610 38500 2:00.00 /opt/homebrew/bin/qemu-system-aarch64`,
  '',
].join('\n');

const FOOTPRINT_OUT = [
  '======================================================================',
  'com.apple.Virtualization.VirtualMachine [38017]: 64-bit    Footprint: 40698504024 B (16384 bytes per page)',
  '======================================================================',
  '',
  'Auxiliary data:',
  '    phys_footprint: 40699503448 B',
  '',
  'qemu-system-aarch64 [610]: 64-bit    Footprint: 1073741824 B (16384 bytes per page)',
].join('\n');

const LSOF_OUT = [
  'p38017', 'f0', 'n/dev/null', 'f3', 'n/Users/u/.lima/errProof/vz-efi', 'f4', 'n/Users/u/.lima/errProof/serialv.log',
  'p38100', 'f3', 'n/Users/u/.lima/win/disk',
  'p38200', 'f3', 'n/Users/u/elsewhere/.lima/other/disk',
].join('\n');

const MEMINFO = [
  'MemTotal:       49232328 kB',
  'MemFree:        12549608 kB',
  'MemAvailable:   47593512 kB',
  'Buffers:           40924 kB',
  'Cached:         34505536 kB',
  'SwapCached:            0 kB',
].join('\n');

describe('parsers', () => {
  it('parses ps cumulative CPU time in every macOS shape', () => {
    expect(parseCpuTime('0:53.07')).toBeCloseTo(53.07);
    expect(parseCpuTime('1465:15.80')).toBeCloseTo(1465 * 60 + 15.8);
    expect(parseCpuTime('2:03:04.50')).toBeCloseTo(2 * 3600 + 3 * 60 + 4.5);
    expect(parseCpuTime('1-02:03:04')).toBeCloseTo(86400 + 2 * 3600 + 3 * 60 + 4);
    expect(parseCpuTime('junk')).toBeNull();
  });

  it('parses ps rows, keeping commands that contain spaces', () => {
    const rows = parsePs(PS_OUT);
    expect(rows).toHaveLength(4);
    expect(rows[1]).toEqual({ pid: 38017, ppid: 1, cpuSeconds: expect.closeTo(87915.8, 1) as number, comm: XPC });
    expect(rows[2].comm).toBe('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  });

  it('parses footprint byte totals per pid, ignoring the auxiliary block', () => {
    expect(parseFootprint(FOOTPRINT_OUT)).toEqual(new Map([[38017, 40698504024], [610, 1073741824]]));
  });

  it('maps a process to the VM whose directory under the Lima home it holds open', () => {
    expect(parseLsofLimaOwners(LSOF_OUT, '/Users/u/.lima')).toEqual(new Map([[38017, 'errProof'], [38100, 'win']]));
  });

  it('parses guest meminfo into used, cache and free bytes', () => {
    expect(parseMeminfo(MEMINFO)).toEqual({
      totalBytes: 49232328 * 1024,
      usedBytes: (49232328 - 47593512) * 1024,
      cacheBytes: (40924 + 34505536) * 1024,
      freeBytes: 12549608 * 1024,
    });
    expect(parseMeminfo('garbage')).toBeNull();
  });

  it('parses docker sizes in binary and decimal units', () => {
    expect(parseDockerSize('830MiB')).toBe(830 * 1024 ** 2);
    expect(parseDockerSize('46.95GiB')).toBeCloseTo(46.95 * GiB);
    expect(parseDockerSize('32.1kB')).toBeCloseTo(32100);
    expect(parseDockerSize('126B')).toBe(126);
    expect(parseDockerSize('--')).toBeNull();
  });

  it('reads file cache per container from cgroup v2 memory.stat, systemd or cgroupfs layout', () => {
    const a = 'a'.repeat(64);
    const b = 'b'.repeat(64);
    const out = [
      `== /sys/fs/cgroup/system.slice/docker-${a}.scope/memory.stat`,
      'anon 1', 'file 2048', 'inactive_file 1024',
      `== /sys/fs/cgroup/docker/${b}/memory.stat`,
      'file 10',
      '== /sys/fs/cgroup/elsewhere/memory.stat',
      'file 99',
    ].join('\n');
    expect(parseCgroupFileCache(out)).toEqual(new Map([[a, 2048], [b, 10]]));
  });

  it('parses docker stats rows', () => {
    const out = [
      '{"CPUPerc":"0.54%","Container":"90196c76fa5f3bbd","ID":"90196c76fa5f","MemPerc":"1.73%","MemUsage":"830MiB / 46.95GiB","Name":"encompass_mysql"}',
      'WARNING: something',
      '{"CPUPerc":"--","ID":"abc","MemPerc":"--","MemUsage":"-- / --","Name":"dead"}',
    ].join('\n');
    expect(parseDockerStats(out)).toEqual([
      { id: '90196c76fa5f', name: 'encompass_mysql', cpuPercent: 0.54, memUsedBytes: 830 * 1024 ** 2, memLimitBytes: expect.closeTo(46.95 * GiB, -3) as number, memPercent: 1.73, cacheBytes: null },
      { id: 'abc', name: 'dead', cpuPercent: null, memUsedBytes: null, memLimitBytes: null, memPercent: null, cacheBytes: null },
    ]);
  });
});

function vm(over: Partial<LimaVmStats> = {}): LimaVmStats {
  return {
    name: 'errProof',
    hostPid: 1,
    hostFootprintBytes: 2 * GiB,
    cpuPercent: 5,
    cpuAvgPercent: 5,
    guest: { totalBytes: 48 * GiB, usedBytes: 2 * GiB, cacheBytes: 0, freeBytes: 46 * GiB },
    ...over,
  };
}

describe('evaluateIssues', () => {
  const host = 128 * GiB;

  it('is quiet for a VM that holds little and idles', () => {
    expect(evaluateIssues([vm()], host)).toEqual([]);
  });

  it('flags a VM holding a quarter of the Mac, naming what the guest actually uses', () => {
    const issues = evaluateIssues([vm({ hostFootprintBytes: 38 * GiB })], host);
    expect(issues).toEqual([
      expect.objectContaining({ vm: 'errProof', kind: 'host-memory', severity: 'warning' }),
    ]);
    expect(issues[0].message).toContain('38 GiB');
    expect(issues[0].message).toContain('2.0 GiB');
  });

  it('goes critical at half the Mac', () => {
    expect(evaluateIssues([vm({ hostFootprintBytes: 70 * GiB })], host)[0].severity).toBe('critical');
  });

  it('flags a guest running out of memory', () => {
    const guest = { totalBytes: 10 * GiB, usedBytes: 9.5 * GiB, cacheBytes: 0, freeBytes: 0.5 * GiB };
    expect(evaluateIssues([vm({ guest })], host)).toEqual([
      expect.objectContaining({ kind: 'guest-memory', severity: 'warning' }),
    ]);
    const nearlyFull = { ...guest, usedBytes: 9.8 * GiB };
    expect(evaluateIssues([vm({ guest: nearlyFull })], host)[0].severity).toBe('critical');
  });

  it('flags sustained CPU from the windowed average, not one busy sample', () => {
    expect(evaluateIssues([vm({ cpuPercent: 400, cpuAvgPercent: 20 })], host)).toEqual([]);
    expect(evaluateIssues([vm({ cpuPercent: 10, cpuAvgPercent: 120 })], host)).toEqual([
      expect.objectContaining({ kind: 'cpu', severity: 'warning' }),
    ]);
  });

  it('judges nothing it could not measure', () => {
    expect(evaluateIssues([vm({ hostFootprintBytes: null, guest: null, cpuAvgPercent: null })], host)).toEqual([]);
  });
});

describe('listRunningVms', () => {
  let home: string;
  beforeEach(() => { home = fs.mkdtempSync(path.join(os.tmpdir(), 'lima-home-')); });
  afterEach(() => { fs.rmSync(home, { recursive: true, force: true }); });

  it('lists VMs whose host agent pid file names a live process, without spawning anything', () => {
    for (const name of ['live', 'dead', 'stopped', '_config']) fs.mkdirSync(path.join(home, name));
    fs.writeFileSync(path.join(home, 'live', 'ha.pid'), `${process.pid}\n`);
    fs.writeFileSync(path.join(home, 'dead', 'ha.pid'), '999999\n');
    fs.writeFileSync(path.join(home, '_config', 'ha.pid'), `${process.pid}\n`);
    expect(listRunningVms(home, (pid) => pid === process.pid)).toEqual([{ name: 'live', haPid: process.pid }]);
  });

  it('returns nothing when the Lima home does not exist', () => {
    expect(listRunningVms(path.join(home, 'missing'))).toEqual([]);
  });
});

describe('createLimaMonitor', () => {
  function setup(opts: { running?: { name: string; haPid: number }[] } = {}) {
    let now = 1_000_000;
    let cpu = 1000;
    const exec = vi.fn(async (bin: string, args: string[]) => {
      if (bin === '/bin/ps') return `38017 1 ${Math.floor(cpu / 60)}:${(cpu % 60).toFixed(2)} ${XPC}\n38011 1 0:01.00 /opt/homebrew/bin/limactl\n`;
      if (bin === '/usr/sbin/lsof') return 'p38017\nf3\nn/Users/u/.lima/errProof/vz-efi\n';
      if (bin === '/usr/bin/footprint') return `x [38017]: 64-bit    Footprint: ${38 * GiB} B (16384 bytes per page)\n`;
      throw new Error(`unexpected ${bin} ${args.join(' ')}`);
    });
    const execLimactl = vi.fn(async () => ({ stdout: MEMINFO, stderr: '', code: 0 }));
    const monitor = createLimaMonitor({
      limaHome: '/Users/u/.lima',
      hostMemoryBytes: 128 * GiB,
      exec,
      execLimactl,
      now: () => now,
      listRunning: () => opts.running ?? [{ name: 'errProof', haPid: 38011 }],
    });
    return {
      monitor, exec, execLimactl,
      advance(ms: number, cpuSeconds: number) { now += ms; cpu += cpuSeconds; },
    };
  }

  it('spawns nothing and reports no VMs when none is running', async () => {
    const { monitor, exec, execLimactl } = setup({ running: [] });
    const snap = await monitor.sample();
    expect(snap.vms).toEqual([]);
    expect(snap.issues).toEqual([]);
    expect(exec).not.toHaveBeenCalled();
    expect(execLimactl).not.toHaveBeenCalled();
  });

  it('measures a vz VM on the Mac and inside the guest, and raises its issues', async () => {
    const { monitor, execLimactl } = setup();
    const snap = await monitor.sample();
    expect(snap.vms).toEqual([
      expect.objectContaining({ name: 'errProof', hostPid: 38017, hostFootprintBytes: 38 * GiB, cpuPercent: null }),
    ]);
    expect(snap.vms[0].guest?.usedBytes).toBe((49232328 - 47593512) * 1024);
    expect(execLimactl).toHaveBeenCalledWith(['shell', 'errProof', '--', 'cat', '/proc/meminfo'], expect.anything());
    expect(snap.issues.map((i) => i.kind)).toEqual(['host-memory']);
    expect(monitor.latest()).toBe(snap);
  });

  it('runs lsof only for a VM process it has not matched yet', async () => {
    const { monitor, exec, advance } = setup();
    await monitor.sample();
    advance(15_000, 3);
    await monitor.sample();
    expect(exec.mock.calls.filter(([bin]) => bin === '/usr/sbin/lsof')).toHaveLength(1);
  });

  it('derives CPU % from cumulative CPU time between samples, and averages over the window', async () => {
    const { monitor, advance } = setup();
    await monitor.sample();
    advance(10_000, 5);
    let snap = await monitor.sample();
    expect(snap.vms[0].cpuPercent).toBeCloseTo(50);
    expect(snap.vms[0].cpuAvgPercent).toBeNull();
    for (let i = 0; i < 40; i++) {
      advance(15_000, 18);
      snap = await monitor.sample();
    }
    expect(snap.vms[0].cpuPercent).toBeCloseTo(120);
    expect(snap.vms[0].cpuAvgPercent).toBeCloseTo(120, 0);
    expect(snap.issues.map((i) => i.kind)).toContain('cpu');
  });

  it('keeps the host numbers when the guest cannot be reached', async () => {
    const { monitor, execLimactl } = setup();
    execLimactl.mockResolvedValueOnce({ stdout: '', stderr: 'ssh: connect', code: 255 });
    const snap = await monitor.sample();
    expect(snap.vms[0]).toMatchObject({ hostFootprintBytes: 38 * GiB, guest: null });
  });

  it('notifies listeners of each snapshot and shares an in-flight sample', async () => {
    const { monitor, exec } = setup();
    const seen = vi.fn();
    monitor.onSnapshot(seen);
    const [a, b] = await Promise.all([monitor.sample(), monitor.sample()]);
    expect(a).toBe(b);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(exec.mock.calls.filter(([bin]) => bin === '/bin/ps')).toHaveLength(1);
  });
});
