import { describe, it, expect } from 'vitest';
import { parseDockerPorts } from '../dockerPorts';

describe('parseDockerPorts', () => {
  it('returns nothing for an empty string', () => {
    expect(parseDockerPorts('')).toEqual({ published: [], exposed: [] });
  });

  it('splits published mappings from exposed-only ports', () => {
    expect(parseDockerPorts('80/tcp, 127.0.0.1:8443->443/tcp, 127.0.0.1:57185->6443/tcp')).toEqual({
      published: [
        { hostIp: '127.0.0.1', hostPort: '8443', containerPort: '443', protocol: 'tcp' },
        { hostIp: '127.0.0.1', hostPort: '57185', containerPort: '6443', protocol: 'tcp' },
      ],
      exposed: [{ port: '80', protocol: 'tcp' }],
    });
  });

  it('folds the IPv6 twin of an all-interfaces binding into one entry', () => {
    expect(parseDockerPorts('0.0.0.0:4000->80/tcp, [::]:4000->80/tcp').published).toEqual([
      { hostIp: '0.0.0.0', hostPort: '4000', containerPort: '80', protocol: 'tcp' },
    ]);
  });

  it('keeps port ranges and udp', () => {
    expect(parseDockerPorts('0.0.0.0:8000-8010->8000-8010/udp').published).toEqual([
      { hostIp: '0.0.0.0', hostPort: '8000-8010', containerPort: '8000-8010', protocol: 'udp' },
    ]);
  });

  it('sorts published mappings by host port', () => {
    const ports = parseDockerPorts('127.0.0.1:9090->30090/tcp, 127.0.0.1:5005->30500/tcp').published;
    expect(ports.map((p) => p.hostPort)).toEqual(['5005', '9090']);
  });

  it('keeps an unrecognised entry as exposed text rather than dropping it', () => {
    expect(parseDockerPorts('weird').exposed).toEqual([{ port: 'weird', protocol: '' }]);
  });
});
