import { describe, it, expect } from 'vitest';
import { parseOsRelease, parseDockerTop, groupProcesses, startCommand, aboutFromLabels } from '../services/container-inspect';

const TOP = [
  'PID                 COMMAND',
  '13593               /sbin/docker-init -- /bin/sh -c nginx-proxy',
  '13702               /bin/sh /usr/bin/nginx-proxy',
  '13848               confd -watch -backend file -file /etc/confd/values.yaml -log-level debug',
  '13849               nginx: master process nginx -g daemon off;',
  '13867               nginx: worker process',
  '13868               nginx: worker process',
  '',
].join('\n');

describe('parseOsRelease', () => {
  it('names the OS with its full version', () => {
    const text = 'NAME="Alpine Linux"\nID=alpine\nVERSION_ID=3.22.2\nPRETTY_NAME="Alpine Linux v3.22"\n';
    expect(parseOsRelease(text)).toBe('Alpine Linux 3.22.2');
  });

  it('falls back to PRETTY_NAME, then NAME', () => {
    expect(parseOsRelease('PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"\n')).toBe('Debian GNU/Linux 12 (bookworm)');
    expect(parseOsRelease("NAME='Wolfi'\n")).toBe('Wolfi');
  });

  it('is null when there is nothing to name', () => {
    expect(parseOsRelease('')).toBeNull();
  });
});

describe('parseDockerTop', () => {
  it('reads pid and the full command line, skipping the header', () => {
    expect(parseDockerTop(TOP).slice(0, 2)).toEqual([
      { pid: 13593, command: '/sbin/docker-init -- /bin/sh -c nginx-proxy' },
      { pid: 13702, command: '/bin/sh /usr/bin/nginx-proxy' },
    ]);
  });
});

describe('groupProcesses', () => {
  it('names each process, folds repeats into a count, and keeps pid order', () => {
    expect(groupProcesses(parseDockerTop(TOP))).toEqual([
      { name: 'docker-init', count: 1, args: '-- /bin/sh -c nginx-proxy', command: '/sbin/docker-init -- /bin/sh -c nginx-proxy' },
      { name: 'nginx-proxy', count: 1, args: '', command: '/bin/sh /usr/bin/nginx-proxy' },
      { name: 'confd', count: 1, args: '-watch -backend file -file /etc/confd/values.yaml -log-level debug', command: 'confd -watch -backend file -file /etc/confd/values.yaml -log-level debug' },
      { name: 'nginx', count: 3, args: 'master process nginx -g daemon off;', command: 'nginx: master process nginx -g daemon off;' },
    ]);
  });

  it('names a script run by a shell after the script, but keeps a shell running -c as the shell', () => {
    expect(groupProcesses([{ pid: 1, command: 'bash /app/run.sh --fast' }])[0]).toMatchObject({ name: 'run.sh', args: '--fast' });
    expect(groupProcesses([{ pid: 1, command: '/bin/sh -c sleep 10' }])[0]).toMatchObject({ name: 'sh', args: '-c sleep 10' });
  });
});

describe('startCommand', () => {
  it('shows what a shell -c entrypoint runs', () => {
    expect(startCommand(['/bin/sh', '-c', 'nginx-proxy'], null)).toBe('nginx-proxy');
  });

  it('joins entrypoint and cmd', () => {
    expect(startCommand(['/usr/local/bin/envoy'], ['-c', '/config/envoy.yaml'])).toBe('/usr/local/bin/envoy -c /config/envoy.yaml');
    expect(startCommand(null, ['node', 'server.js'])).toBe('node server.js');
  });

  it('is null when the image says nothing', () => {
    expect(startCommand(null, null)).toBeNull();
  });
});

describe('aboutFromLabels', () => {
  it('reads the OCI description, source, license and version', () => {
    expect(aboutFromLabels({
      'org.opencontainers.image.description': "Little helper to run CNCF's k3s in Docker",
      'org.opencontainers.image.source': 'https://github.com/k3d-io/k3d',
      'org.opencontainers.image.licenses': 'MIT',
      'org.opencontainers.image.version': '5',
    })).toEqual({
      description: "Little helper to run CNCF's k3s in Docker",
      source: 'https://github.com/k3d-io/k3d',
      license: 'MIT',
      version: '5',
    });
  });

  it('uses the title when there is no description, and the url when there is no source', () => {
    expect(aboutFromLabels({ 'org.opencontainers.image.title': 'k3d', 'org.opencontainers.image.url': 'https://k3d.io' }))
      .toMatchObject({ description: 'k3d', source: 'https://k3d.io' });
  });

  it('drops a source that is not a web link', () => {
    expect(aboutFromLabels({ 'org.opencontainers.image.source': 'javascript:alert(1)' }).source).toBeNull();
  });

  it('is all null without labels', () => {
    expect(aboutFromLabels(null)).toEqual({ description: null, source: null, license: null, version: null });
  });
});
