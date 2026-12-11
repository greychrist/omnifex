import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase, type Database } from '../services/database';

describe('hidden_projects table (v37)', () => {
  let db: Database;

  beforeEach(() => { db = createDatabase(':memory:'); });
  afterEach(() => { db.close(); });

  it('exists with a project_path primary key', () => {
    const cols = db.raw.prepare('PRAGMA table_info(hidden_projects)').all() as { name: string; pk: number }[];
    expect(cols).toEqual([expect.objectContaining({ name: 'project_path', pk: 1 })]);
  });
});
