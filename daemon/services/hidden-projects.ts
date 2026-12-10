import type { Database } from './database';

export interface HiddenProjectsService {
  list(): string[];
  setHidden(projectPath: string, hidden: boolean): void;
}

export function createHiddenProjectsService(db: Database): HiddenProjectsService {
  const raw = db.raw;
  const listStmt = raw.prepare('SELECT project_path FROM hidden_projects');
  const hideStmt = raw.prepare(
    'INSERT INTO hidden_projects (project_path) VALUES (?) ON CONFLICT(project_path) DO NOTHING',
  );
  const unhideStmt = raw.prepare('DELETE FROM hidden_projects WHERE project_path = ?');

  return {
    list: () => (listStmt.all() as { project_path: string }[]).map((r) => r.project_path),
    setHidden(projectPath, hidden) {
      if (hidden) hideStmt.run(projectPath);
      else unhideStmt.run(projectPath);
    },
  };
}
