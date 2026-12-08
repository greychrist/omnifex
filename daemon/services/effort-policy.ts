import { promises as fsp } from 'node:fs';
import * as path from 'node:path';

export type PolicyEffortLevel = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface EffortPolicy {
  locked: PolicyEffortLevel | null;
  max: PolicyEffortLevel | null;
}

export const MANAGED_SETTINGS_PATH = '/Library/Application Support/ClaudeCode/managed-settings.json';

const ORDER: readonly PolicyEffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max'];

function level(value: unknown): PolicyEffortLevel | null {
  return typeof value === 'string' && (ORDER as readonly string[]).includes(value) ? (value as PolicyEffortLevel) : null;
}

async function readJson(file: string): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = JSON.parse(await fsp.readFile(file, 'utf-8'));
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

// The CLI honors lockedEffortLevel only from managed settings; maxEffortLevel from any file, lowest wins.
export async function readEffortPolicy(configDir: string, managedPath = MANAGED_SETTINGS_PATH): Promise<EffortPolicy> {
  const [managed, remote, user] = await Promise.all([
    readJson(managedPath),
    readJson(path.join(configDir, 'remote-settings.json')),
    readJson(path.join(configDir, 'settings.json')),
  ]);
  const locked = level(managed.lockedEffortLevel) ?? level(remote.lockedEffortLevel);
  const caps = [managed, remote, user].map((s) => level(s.maxEffortLevel)).filter((l): l is PolicyEffortLevel => l !== null);
  const lowest = caps.length ? caps.reduce((a, b) => (ORDER.indexOf(b) < ORDER.indexOf(a) ? b : a)) : null;
  return { locked, max: lowest === 'max' ? null : lowest };
}
