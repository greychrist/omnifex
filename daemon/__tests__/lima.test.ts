import { describe, it, expect, vi } from 'vitest';
import { createLimaService, limactlSearchPath } from '../services/lima';

function makeFakeExec(map: Record<string, { stdout: string; stderr?: string; code?: number }>) {
  return vi.fn(async (args: string[]) => {
    const key = args.join(' ');
    const hit = map[key];
    if (!hit) {
      const err: NodeJS.ErrnoException = new Error(`unexpected limactl args: ${key}`);
      err.code = 'ENOENT';
      throw err;
    }
    return { stdout: hit.stdout, stderr: hit.stderr ?? '', code: hit.code ?? 0 };
  });
}

describe('lima service', () => {
  describe('isInstalled', () => {
    it('returns true when limactl --version succeeds', async () => {
      const exec = makeFakeExec({
        '--version': { stdout: 'limactl version 1.0.0\n' },
      });
      const service = createLimaService({ execLimactl: exec });
      expect(await service.isInstalled()).toBe(true);
    });

    it('returns false when limactl is missing (ENOENT)', async () => {
      const exec = vi.fn(async () => {
        const err: NodeJS.ErrnoException = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      });
      const service = createLimaService({ execLimactl: exec });
      expect(await service.isInstalled()).toBe(false);
    });
  });

  describe('listVms', () => {
    it('parses NDJSON output from `limactl list --json`', async () => {
      const exec = makeFakeExec({
        'list --json': {
          stdout:
            '{"name":"default","status":"Running","arch":"aarch64","cpus":4,"memory":4294967296,"disk":107374182400,"dir":"/Users/u/.lima/default"}\n' +
            '{"name":"docker","status":"Stopped","arch":"aarch64","cpus":2,"memory":2147483648,"disk":53687091200,"dir":"/Users/u/.lima/docker"}\n',
        },
      });
      const service = createLimaService({ execLimactl: exec });
      const vms = await service.listVms();

      expect(vms).toHaveLength(2);
      expect(vms[0]).toMatchObject({
        name: 'default',
        status: 'Running',
        arch: 'aarch64',
        cpus: 4,
        memoryBytes: 4294967296,
        diskBytes: 107374182400,
        dir: '/Users/u/.lima/default',
      });
      expect(vms[1].name).toBe('docker');
      expect(vms[1].status).toBe('Stopped');
    });

    it('returns [] when limactl is not installed', async () => {
      const exec = vi.fn(async () => {
        const err: NodeJS.ErrnoException = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      });
      const service = createLimaService({ execLimactl: exec });
      expect(await service.listVms()).toEqual([]);
    });

    it('returns [] when no VMs are configured (empty stdout)', async () => {
      const exec = makeFakeExec({ 'list --json': { stdout: '' } });
      const service = createLimaService({ execLimactl: exec });
      expect(await service.listVms()).toEqual([]);
    });

    it('skips malformed JSON lines without throwing', async () => {
      const exec = makeFakeExec({
        'list --json': {
          stdout:
            '{"name":"good","status":"Running","arch":"aarch64","cpus":2,"memory":1024,"disk":2048,"dir":"/d"}\n' +
            'not-json-at-all\n' +
            '{"name":"another","status":"Stopped","arch":"x86_64","cpus":1,"memory":512,"disk":1024,"dir":"/e"}\n',
        },
      });
      const service = createLimaService({ execLimactl: exec });
      const vms = await service.listVms();
      expect(vms.map((v) => v.name)).toEqual(['good', 'another']);
    });
  });

  describe('containerStats', () => {
    const full = '90196c76fa5f3bbd0f277664d0f0ae1ba7faf96063e1adc22e0ce7ffd63e863b';
    const stdout = [
      '{"CPUPerc":"0.54%","ID":"90196c76fa5f","MemPerc":"1.73%","MemUsage":"830MiB / 46.95GiB","Name":"db"}',
      '{"CPUPerc":"1.00%","ID":"572b8a337c96","MemPerc":"0.35%","MemUsage":"169MiB / 46.95GiB","Name":"web"}',
      `== /sys/fs/cgroup/system.slice/docker-${full}.scope/memory.stat`,
      'anon 600031232',
      'file 33420304384',
      'inactive_file 33364463616',
      '',
    ].join('\n');

    it('reads docker stats and each container\'s cgroup file cache in one shell', async () => {
      const exec = vi.fn(async (_args: string[]) => ({ stdout, stderr: '', code: 0 }));
      const stats = await createLimaService({ execLimactl: exec }).containerStats('default');
      expect(stats).toEqual([
        expect.objectContaining({ id: '90196c76fa5f', name: 'db', cpuPercent: 0.54, memUsedBytes: 830 * 1024 ** 2, cacheBytes: 33420304384 }),
        expect.objectContaining({ id: '572b8a337c96', name: 'web', cacheBytes: null }),
      ]);
      expect(exec).toHaveBeenCalledTimes(1);
      const [args] = exec.mock.calls[0];
      expect(args.slice(0, 4)).toEqual(['shell', 'default', '--', 'sh']);
      expect(args.join(' ')).toContain('docker stats --no-stream');
      expect(args.join(' ')).toContain('memory.stat');
      expect(exec.mock.calls[0]).toEqual([expect.any(Array), { timeoutMs: 15000 }]);
    });

    it('returns [] when docker is unreachable', async () => {
      const exec = vi.fn(async () => ({ stdout: '', stderr: 'Cannot connect to the Docker daemon', code: 1 }));
      expect(await createLimaService({ execLimactl: exec }).containerStats('default')).toEqual([]);
    });
  });

  describe('listContainers', () => {
    it('runs `limactl shell <name> docker ps -a --format=json` and parses NDJSON', async () => {
      const exec = makeFakeExec({
        'shell default -- docker ps -a --format={{json .}}': {
          stdout:
            '{"ID":"abc123","Names":"redis","Image":"redis:7","State":"running","Status":"Up 2 hours","Ports":"0.0.0.0:6379->6379/tcp"}\n' +
            '{"ID":"def456","Names":"db","Image":"postgres:15","State":"exited","Status":"Exited (0) 5 minutes ago","Ports":""}\n',
        },
      });
      const service = createLimaService({ execLimactl: exec });
      const containers = await service.listContainers('default');

      expect(containers).toHaveLength(2);
      expect(containers[0]).toMatchObject({
        id: 'abc123',
        name: 'redis',
        image: 'redis:7',
        state: 'running',
        status: 'Up 2 hours',
        ports: '0.0.0.0:6379->6379/tcp',
      });
      expect(containers[1].name).toBe('db');
      expect(containers[1].state).toBe('exited');
    });

    it('returns [] when the shell command fails (e.g. VM stopped, docker missing)', async () => {
      const exec = vi.fn(async () => ({
        stdout: '',
        stderr: 'instance "default" is stopped',
        code: 1,
      }));
      const service = createLimaService({ execLimactl: exec });
      expect(await service.listContainers('default')).toEqual([]);
    });

    it('returns [] when limactl itself is missing', async () => {
      const exec = vi.fn(async () => {
        const err: NodeJS.ErrnoException = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      });
      const service = createLimaService({ execLimactl: exec });
      expect(await service.listContainers('default')).toEqual([]);
    });
  });

  describe('startVm', () => {
    it('runs `limactl start <name>` and resolves on success', async () => {
      const exec = makeFakeExec({ 'start default': { stdout: 'READY' } });
      const service = createLimaService({ execLimactl: exec });
      await expect(service.startVm('default')).resolves.toBeUndefined();
      expect(exec).toHaveBeenCalledWith(['start', 'default'], expect.objectContaining({ timeoutMs: expect.any(Number) }));
    });

    it('rejects with the stderr message on non-zero exit', async () => {
      const exec = vi.fn(async () => ({ stdout: '', stderr: 'instance is broken', code: 1 }));
      const service = createLimaService({ execLimactl: exec });
      await expect(service.startVm('default')).rejects.toThrow(/instance is broken/);
    });

    it('rejects when limactl is missing', async () => {
      const exec = vi.fn(async () => {
        const err: NodeJS.ErrnoException = new Error('not found');
        err.code = 'ENOENT';
        throw err;
      });
      const service = createLimaService({ execLimactl: exec });
      await expect(service.startVm('default')).rejects.toThrow();
    });
  });

  describe('stopVm', () => {
    it('runs `limactl stop <name>` and resolves on success', async () => {
      const exec = makeFakeExec({ 'stop default': { stdout: 'has shut down' } });
      const service = createLimaService({ execLimactl: exec });
      await expect(service.stopVm('default')).resolves.toBeUndefined();
      expect(exec).toHaveBeenCalledWith(['stop', 'default'], expect.objectContaining({ timeoutMs: expect.any(Number) }));
    });

    it('rejects with the stderr message on non-zero exit', async () => {
      const exec = vi.fn(async () => ({ stdout: '', stderr: 'no such instance', code: 1 }));
      const service = createLimaService({ execLimactl: exec });
      await expect(service.stopVm('ghost')).rejects.toThrow(/no such instance/);
    });
  });

  describe('startContainer', () => {
    it('runs `limactl shell <vm> docker start <id>` (non-destructive)', async () => {
      const exec = makeFakeExec({
        'shell default -- docker start abc123': { stdout: 'abc123\n' },
      });
      const service = createLimaService({ execLimactl: exec });
      await expect(service.startContainer('default', 'abc123')).resolves.toBeUndefined();
    });

    it('rejects with the stderr message on non-zero exit', async () => {
      const exec = vi.fn(async () => ({
        stdout: '',
        stderr: 'No such container: zzz',
        code: 1,
      }));
      const service = createLimaService({ execLimactl: exec });
      await expect(service.startContainer('default', 'zzz')).rejects.toThrow(/No such container/);
    });
  });

  describe('stopContainer', () => {
    it('runs `limactl shell <vm> docker stop <id>` (non-destructive)', async () => {
      const exec = makeFakeExec({
        'shell default -- docker stop abc123': { stdout: 'abc123\n' },
      });
      const service = createLimaService({ execLimactl: exec });
      await expect(service.stopContainer('default', 'abc123')).resolves.toBeUndefined();
    });

    it('rejects with the stderr message on non-zero exit', async () => {
      const exec = vi.fn(async () => ({
        stdout: '',
        stderr: 'No such container: zzz',
        code: 1,
      }));
      const service = createLimaService({ execLimactl: exec });
      await expect(service.stopContainer('default', 'zzz')).rejects.toThrow(/No such container/);
    });
  });

  describe('VMs started from OmniFex', () => {
    const listing = (status: Record<string, string>) =>
      Object.entries(status)
        .map(([name, s]) => JSON.stringify({ name, status: s, arch: 'aarch64', cpus: 1, memory: 1, disk: 1, dir: `/l/${name}` }))
        .join('\n') + '\n';

    function memoryStore(initial: string[] = []) {
      let names = [...initial];
      return {
        load: () => [...names],
        save: (next: string[]) => { names = [...next]; },
        get names() { return names; },
      };
    }

    it('stops, on shutdown, a VM it started that is still running', async () => {
      const store = memoryStore();
      const exec = makeFakeExec({
        'start dev': { stdout: '' },
        'list --json': { stdout: listing({ dev: 'Running', other: 'Running' }) },
        'stop dev': { stdout: '' },
      });
      const service = createLimaService({ execLimactl: exec, startedStore: store });

      await service.startVm('dev');
      await service.stopStartedVms();

      const calls = exec.mock.calls.map((c) => c[0].join(' '));
      expect(calls).toContain('stop dev');
      expect(calls).not.toContain('stop other');
      expect(store.names).toEqual([]);
    });

    it('never stops a VM it did not start', async () => {
      const exec = makeFakeExec({ 'list --json': { stdout: listing({ mine: 'Running' }) } });
      const service = createLimaService({ execLimactl: exec, startedStore: memoryStore() });

      await service.stopStartedVms();

      expect(exec.mock.calls.map((c) => c[0].join(' '))).toEqual([]);
    });

    it('forgets a VM once it is stopped from OmniFex', async () => {
      const store = memoryStore();
      const exec = makeFakeExec({ 'start dev': { stdout: '' }, 'stop dev': { stdout: '' } });
      const service = createLimaService({ execLimactl: exec, startedStore: store });

      await service.startVm('dev');
      expect(store.names).toEqual(['dev']);
      await service.stopVm('dev');
      expect(store.names).toEqual([]);
    });

    it('does not record a VM whose start failed', async () => {
      const store = memoryStore();
      const exec = makeFakeExec({ 'start dev': { stdout: '', stderr: 'boom', code: 1 } });
      const service = createLimaService({ execLimactl: exec, startedStore: store });

      await expect(service.startVm('dev')).rejects.toThrow('boom');
      expect(store.names).toEqual([]);
    });

    it('remembers VMs across a daemon restart and skips ones already stopped', async () => {
      const store = memoryStore(['dev', 'gone']);
      const exec = makeFakeExec({
        'list --json': { stdout: listing({ dev: 'Running', gone: 'Stopped' }) },
        'stop dev': { stdout: '' },
      });
      const service = createLimaService({ execLimactl: exec, startedStore: store });

      await service.stopStartedVms();

      const calls = exec.mock.calls.map((c) => c[0].join(' '));
      expect(calls).toEqual(['list --json', 'stop dev']);
      expect(store.names).toEqual([]);
    });

    it.each([
      ['exits non-zero', async () => ({ stdout: '', stderr: 'boom', code: 1 })],
      ['throws', async () => { throw new Error('limactl gone'); }],
    ])('keeps every name when the listing %s', async (_label, execLimactl) => {
      const store = memoryStore(['dev']);
      const service = createLimaService({ execLimactl, startedStore: store });

      await service.stopStartedVms();

      expect(store.names).toEqual(['dev']);
    });

    it('stops several VMs in parallel and keeps the name of one that failed to stop', async () => {
      const store = memoryStore(['a', 'b']);
      const exec = makeFakeExec({
        'list --json': { stdout: listing({ a: 'Running', b: 'Running' }) },
        'stop a': { stdout: '' },
        'stop b': { stdout: '', stderr: 'stuck', code: 1 },
      });
      const service = createLimaService({ execLimactl: exec, startedStore: store });

      await service.stopStartedVms();

      expect(store.names).toEqual(['b']);
    });
  });
});

describe('createFileStartedVmStore', () => {
  it('round-trips names through a JSON file and reads a missing or corrupt file as empty', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { createFileStartedVmStore } = await import('../services/lima');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lima-store-'));
    const file = path.join(dir, 'nested', 'lima-started.json');

    const store = createFileStartedVmStore(file);
    expect(store.load()).toEqual([]);
    store.save(['dev', 'ci']);
    expect(createFileStartedVmStore(file).load()).toEqual(['dev', 'ci']);

    fs.writeFileSync(file, '{not json');
    expect(store.load()).toEqual([]);
    fs.writeFileSync(file, '{"a":1}');
    expect(store.load()).toEqual([]);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('runningStartedVms', () => {
  it('lists only the VMs OmniFex started that are running now', async () => {
    const exec = vi.fn(async (args: string[]) => {
      if (args.join(' ') !== 'list --json') throw new Error(`unexpected ${args.join(' ')}`);
      return {
        stdout: ['a', 'b', 'c']
          .map((name, i) => JSON.stringify({ name, status: i === 1 ? 'Stopped' : 'Running', arch: 'x', cpus: 1, memory: 1, disk: 1, dir: '' }))
          .join('\n'),
        stderr: '',
        code: 0,
      };
    });
    const service = createLimaService({ execLimactl: exec, startedStore: { load: () => ['a', 'b'], save: () => {} } });

    expect(await service.runningStartedVms()).toEqual(['a']);
  });

  it.each([
    ['fails', async () => { throw Object.assign(new Error('spawn limactl ENOENT'), { code: 'ENOENT' }); }],
    ['exits non-zero', async () => ({ stdout: '', stderr: 'boom', code: 1 })],
  ])('reports every recorded VM when the listing %s, so the quit prompt still asks', async (_label, execLimactl) => {
    const service = createLimaService({ execLimactl, startedStore: { load: () => ['a', 'b'], save: () => {} } });

    expect(await service.runningStartedVms()).toEqual(['a', 'b']);
  });

  it('asks limactl nothing when OmniFex started no VM', async () => {
    const exec = vi.fn();
    const service = createLimaService({ execLimactl: exec, startedStore: { load: () => [], save: () => {} } });

    expect(await service.runningStartedVms()).toEqual([]);
    expect(exec).not.toHaveBeenCalled();
  });
});

describe('keep-VMs-once marker', () => {
  it('is consumed exactly once', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { createKeepVmsOnce } = await import('../services/lima');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lima-keep-'));
    const marker = createKeepVmsOnce(path.join(dir, 'lima-keep-once'));

    expect(marker.consume()).toBe(false);
    marker.set();
    expect(marker.consume()).toBe(true);
    expect(marker.consume()).toBe(false);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('createInstanceLima', () => {
  async function scratch() {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { createInstanceLima } = await import('../services/lima');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lima-instance-'));
    return { fs, path, dir, createInstanceLima, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
  }
  const running = (names: string[]) => ({
    stdout: names.map((name) => JSON.stringify({ name, status: 'Running', arch: 'x', cpus: 1, memory: 1, disk: 1, dir: '' })).join('\n'),
  });

  it('remembers a VM it starts in the state folder, where a second instance object finds it', async () => {
    const s = await scratch();
    const exec = makeFakeExec({ 'start dev': { stdout: '' }, 'list --json': running(['dev']) });

    await s.createInstanceLima(s.dir, { execLimactl: exec }).service.startVm('dev');

    expect(await s.createInstanceLima(s.dir, { execLimactl: exec }).service.runningStartedVms()).toEqual(['dev']);
    expect(s.fs.existsSync(s.path.join(s.dir, 'lima-started.json'))).toBe(true);
    s.cleanup();
  });

  it('shutdown stops the VMs it started', async () => {
    const s = await scratch();
    const exec = makeFakeExec({ 'start dev': { stdout: '' }, 'list --json': running(['dev']), 'stop dev': { stdout: '' } });
    const lima = s.createInstanceLima(s.dir, { execLimactl: exec });
    await lima.service.startVm('dev');

    await lima.shutdown();

    expect(exec).toHaveBeenCalledWith(['stop', 'dev'], expect.anything());
    s.cleanup();
  });

  it('shutdown leaves them running once after keepVmsOnce.set(), from any instance object', async () => {
    const s = await scratch();
    const exec = makeFakeExec({ 'start dev': { stdout: '' }, 'list --json': running(['dev']), 'stop dev': { stdout: '' } });
    const lima = s.createInstanceLima(s.dir, { execLimactl: exec });
    await lima.service.startVm('dev');
    s.createInstanceLima(s.dir).keepVmsOnce.set();

    await lima.shutdown();
    expect(exec).not.toHaveBeenCalledWith(['stop', 'dev'], expect.anything());

    await lima.shutdown();
    expect(exec).toHaveBeenCalledWith(['stop', 'dev'], expect.anything());
    s.cleanup();
  });

  it('shutdown gives up after its budget', async () => {
    const s = await scratch();
    s.fs.writeFileSync(s.path.join(s.dir, 'lima-started.json'), '["dev"]');
    const hang = s.createInstanceLima(s.dir, { execLimactl: () => new Promise(() => {}) });

    await hang.shutdown(5);
    s.cleanup();
  });
});

describe('limactlSearchPath', () => {
  it('adds the standard install directories a GUI-launched PATH lacks', () => {
    expect(limactlSearchPath('/usr/bin:/bin').split(':')).toEqual(['/usr/bin', '/bin', '/opt/homebrew/bin', '/usr/local/bin']);
  });

  it('keeps PATH order and adds no duplicates', () => {
    expect(limactlSearchPath('/usr/local/bin:/usr/bin').split(':')).toEqual(['/usr/local/bin', '/usr/bin', '/opt/homebrew/bin']);
  });

  it('works with no PATH at all', () => {
    expect(limactlSearchPath(undefined).split(':')).toEqual(['/opt/homebrew/bin', '/usr/local/bin']);
  });
});

describe('inspectContainer', () => {
  const IMAGE_ID = 'sha256:1cf6';
  const containerJson = (running: boolean) => JSON.stringify({
    Image: IMAGE_ID,
    State: { Running: running },
    Config: { Entrypoint: ['/bin/sh', '-c', 'nginx-proxy'], Cmd: null, Labels: { 'k3d.cluster.token': 'secret' } },
  });
  const imageJson = JSON.stringify({
    Created: '2026-06-02T14:31:44.980860739Z',
    Os: 'linux',
    Architecture: 'arm64',
    Config: { Labels: { 'org.opencontainers.image.description': 'Little helper', 'org.opencontainers.image.source': 'https://github.com/k3d-io/k3d' } },
  });
  const base = (running: boolean) => ({
    'shell k3d -- docker inspect --format={{json .}} lb': { stdout: containerJson(running) + '\n' },
    [`shell k3d -- docker image inspect --format={{json .}} ${IMAGE_ID}`]: { stdout: imageJson + '\n' },
  });

  it('reads a running container: image facts, OS and grouped processes', async () => {
    const exec = makeFakeExec({
      ...base(true),
      'shell k3d -- docker top lb -o pid,args': { stdout: 'PID COMMAND\n1 nginx: master process nginx\n2 nginx: worker process\n' },
      'shell k3d -- docker exec lb cat /etc/os-release': { stdout: 'NAME="Alpine Linux"\nVERSION_ID=3.22.2\n' },
    });
    const info = await createLimaService({ execLimactl: exec }).inspectContainer('k3d', 'lb');
    expect(info).toEqual({
      running: true,
      about: { description: 'Little helper', source: 'https://github.com/k3d-io/k3d', license: null, version: null },
      platform: 'linux/arm64',
      built: '2026-06-02T14:31:44.980860739Z',
      starts: 'nginx-proxy',
      os: 'Alpine Linux 3.22.2',
      osUnavailable: null,
      processes: [{ name: 'nginx', count: 2, args: 'master process nginx', command: 'nginx: master process nginx' }],
    });
    expect(JSON.stringify(info)).not.toContain('secret');
  });

  it('says why the OS is unknown when the image cannot show it', async () => {
    const exec = makeFakeExec({
      ...base(true),
      'shell k3d -- docker top lb -o pid,args': { stdout: 'PID COMMAND\n1 /app/server\n' },
      'shell k3d -- docker exec lb cat /etc/os-release': { stdout: '', stderr: 'executable file not found', code: 127 },
    });
    const info = await createLimaService({ execLimactl: exec }).inspectContainer('k3d', 'lb');
    expect(info).toMatchObject({ os: null, osUnavailable: 'unreadable' });
  });

  it('asks nothing of a stopped container but its image', async () => {
    const exec = makeFakeExec(base(false));
    const info = await createLimaService({ execLimactl: exec }).inspectContainer('k3d', 'lb');
    expect(info).toMatchObject({ running: false, os: null, osUnavailable: 'not-running', processes: null, starts: 'nginx-proxy' });
    expect(exec).toHaveBeenCalledTimes(2);
  });

  it('keeps the container facts when the image cannot be read', async () => {
    const exec = makeFakeExec({
      'shell k3d -- docker inspect --format={{json .}} lb': { stdout: containerJson(false) },
      [`shell k3d -- docker image inspect --format={{json .}} ${IMAGE_ID}`]: { stdout: '', code: 1 },
    });
    const info = await createLimaService({ execLimactl: exec }).inspectContainer('k3d', 'lb');
    expect(info).toMatchObject({ platform: null, built: null, about: { description: null }, starts: 'nginx-proxy' });
  });

  it('throws when the container cannot be inspected', async () => {
    const exec = makeFakeExec({
      'shell k3d -- docker inspect --format={{json .}} gone': { stdout: '', stderr: 'No such object: gone', code: 1 },
    });
    await expect(createLimaService({ execLimactl: exec }).inspectContainer('k3d', 'gone')).rejects.toThrow('No such object: gone');
  });
});
