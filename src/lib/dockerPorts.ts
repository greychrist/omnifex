export interface PublishedPort {
  hostIp: string;
  hostPort: string;
  containerPort: string;
  protocol: string;
}

export interface ExposedPort {
  port: string;
  protocol: string;
}

export interface DockerPorts {
  published: PublishedPort[];
  exposed: ExposedPort[];
}

const PUBLISHED = /^(\[[^\]]*\]|[^:]+):([\d-]+)->([\d-]+)\/(\w+)$/;
const EXPOSED = /^([\d-]+)\/(\w+)$/;

const ALL_INTERFACES = new Set(['0.0.0.0', '[::]', '::']);

function firstPort(range: string): number {
  return Number.parseInt(range, 10);
}

export function parseDockerPorts(raw: string): DockerPorts {
  const published: PublishedPort[] = [];
  const exposed: ExposedPort[] = [];
  const seen = new Set<string>();

  for (const entry of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
    const pub = PUBLISHED.exec(entry);
    if (pub) {
      const [, hostIp, hostPort, containerPort, protocol] = pub;
      const scope = ALL_INTERFACES.has(hostIp) ? '*' : hostIp;
      const key = `${scope}|${hostPort}|${containerPort}|${protocol}`;
      if (seen.has(key)) continue;
      seen.add(key);
      published.push({ hostIp: scope === '*' ? '0.0.0.0' : hostIp, hostPort, containerPort, protocol });
      continue;
    }
    const exp = EXPOSED.exec(entry);
    exposed.push(exp ? { port: exp[1], protocol: exp[2] } : { port: entry, protocol: '' });
  }

  published.sort((a, b) => firstPort(a.hostPort) - firstPort(b.hostPort));
  return { published, exposed };
}
