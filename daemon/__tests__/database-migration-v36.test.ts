import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase, runMigrations, type Database } from '../services/database';

describe('model_pricing long-prompt tier columns (v36)', () => {
  let db: Database;

  beforeEach(() => { db = createDatabase(':memory:'); });
  afterEach(() => { db.close(); });

  const columns = (): string[] =>
    (db.raw.prepare('PRAGMA table_info(model_pricing)').all() as { name: string }[]).map((c) => c.name);

  const TIER = ['long_prompt_above', 'long_input_per_m', 'long_output_per_m'];

  it('exist on a fresh install', () => {
    expect(columns()).toEqual(expect.arrayContaining(TIER));
  });

  it('are added to a v35 table, keeping its rows', () => {
    db.raw.exec('DROP TABLE model_pricing');
    db.raw.exec(`CREATE TABLE model_pricing (
      id INTEGER PRIMARY KEY AUTOINCREMENT, pattern TEXT NOT NULL,
      effective_from TEXT NOT NULL DEFAULT '1970-01-01',
      input_per_m REAL, output_per_m REAL, fast_input_per_m REAL, fast_output_per_m REAL,
      cache_read_per_m REAL, cache_write_5m_per_m REAL, cache_write_1h_per_m REAL,
      label TEXT, context_window INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (pattern, effective_from))`);
    db.raw.prepare("INSERT INTO model_pricing (pattern, input_per_m) VALUES ('haiku-5-5', 0.2)").run();
    // `>=`: runMigrations gates on MAX(version).
    db.raw.prepare('DELETE FROM schema_version WHERE version >= 36').run();
    runMigrations(db.raw);
    expect(columns()).toEqual(expect.arrayContaining(TIER));
    expect(db.raw.prepare("SELECT input_per_m, long_prompt_above FROM model_pricing WHERE pattern='haiku-5-5'").get())
      .toEqual({ input_per_m: 0.2, long_prompt_above: null });
  });

  it('is idempotent on a table that already has them', () => {
    db.raw.prepare('DELETE FROM schema_version WHERE version >= 36').run();
    expect(() => runMigrations(db.raw)).not.toThrow();
  });
});
