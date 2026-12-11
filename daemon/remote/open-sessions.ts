import path from 'node:path';

export function hasActiveSessionIn(
  metas: readonly { sessionId: string; projectPath: string }[],
  isActive: (sessionId: string) => boolean,
  projectPath: string,
): boolean {
  const root = path.resolve(projectPath);
  return metas.some((m) => {
    const p = path.resolve(m.projectPath);
    return (p === root || p.startsWith(root + path.sep)) && isActive(m.sessionId);
  });
}
