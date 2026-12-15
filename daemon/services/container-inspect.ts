export interface ContainerProcess {
  name: string;
  count: number;
  args: string;
  command: string;
}

export interface ContainerAbout {
  description: string | null;
  source: string | null;
  license: string | null;
  version: string | null;
}

export interface ContainerInsight {
  running: boolean;
  about: ContainerAbout;
  platform: string | null;
  built: string | null;
  starts: string | null;
  os: string | null;
  osUnavailable: 'not-running' | 'unreadable' | null;
  processes: ContainerProcess[] | null;
}

const SHELLS = new Set(['sh', 'bash', 'ash', 'dash', 'zsh']);

function unquote(value: string): string {
  const v = value.trim();
  const q = v.startsWith('"') ? '"' : v.startsWith("'") ? "'" : null;
  return q && v.length >= 2 && v.endsWith(q) ? v.slice(1, -1) : v;
}

export function parseOsRelease(text: string): string | null {
  const fields = new Map<string, string>();
  for (const line of text.split('\n')) {
    const eq = line.indexOf('=');
    if (eq > 0) fields.set(line.slice(0, eq).trim(), unquote(line.slice(eq + 1)));
  }
  const name = fields.get('NAME');
  const version = fields.get('VERSION_ID');
  if (name && version) return `${name} ${version}`;
  return fields.get('PRETTY_NAME') || name || null;
}

export function parseDockerTop(stdout: string): { pid: number; command: string }[] {
  const out: { pid: number; command: string }[] = [];
  for (const line of stdout.split('\n')) {
    const m = /^\s*(\d+)\s+(.+?)\s*$/.exec(line);
    if (m) out.push({ pid: Number(m[1]), command: m[2] });
  }
  return out;
}

function basename(token: string): string {
  return token.slice(token.lastIndexOf('/') + 1);
}

function describeProcess(command: string): { name: string; args: string } {
  const tokens = command.split(/\s+/);
  const first = tokens[0] ?? '';
  if (first.endsWith(':')) return { name: first.slice(0, -1), args: tokens.slice(1).join(' ') };
  const program = basename(first);
  const script = tokens[1];
  if (SHELLS.has(program) && script && !script.startsWith('-')) {
    return { name: basename(script), args: tokens.slice(2).join(' ') };
  }
  return { name: program, args: tokens.slice(1).join(' ') };
}

export function groupProcesses(procs: { pid: number; command: string }[]): ContainerProcess[] {
  const byName = new Map<string, ContainerProcess>();
  for (const { command } of [...procs].sort((a, b) => a.pid - b.pid)) {
    const { name, args } = describeProcess(command);
    const seen = byName.get(name);
    if (seen) seen.count += 1;
    else byName.set(name, { name, count: 1, args, command });
  }
  return [...byName.values()];
}

export function startCommand(entrypoint: string[] | null | undefined, cmd: string[] | null | undefined): string | null {
  const ep = entrypoint ?? [];
  if (ep.length === 3 && SHELLS.has(basename(ep[0])) && ep[1] === '-c' && !(cmd?.length)) return ep[2];
  const all = [...ep, ...(cmd ?? [])];
  return all.length ? all.join(' ') : null;
}

const OCI = 'org.opencontainers.image.';

function webLink(value: string | undefined): string | null {
  return value && /^https?:\/\//i.test(value) ? value : null;
}

export function aboutFromLabels(labels: Record<string, string> | null | undefined): ContainerAbout {
  const l = labels ?? {};
  return {
    description: l[`${OCI}description`] || l[`${OCI}title`] || null,
    source: webLink(l[`${OCI}source`]) ?? webLink(l[`${OCI}url`]),
    license: l[`${OCI}licenses`] || null,
    version: l[`${OCI}version`] || null,
  };
}
