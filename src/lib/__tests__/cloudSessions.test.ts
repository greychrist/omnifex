import { describe, expect, it } from 'vitest';
import { parseCloudSessionRef } from '../cloudSessions';

describe('parseCloudSessionRef', () => {
  it.each([
    ['https://claude.ai/code/session_01Abc', 'session_01Abc'],
    ['  https://claude.ai/code/session_01Abc?from=phone ', 'session_01Abc'],
    ['session_01Abc', 'session_01Abc'],
    ['cse_01Abc', 'cse_01Abc'],
  ])('reads %s', (text, id) => { expect(parseCloudSessionRef(text)).toBe(id); });

  it.each(['', 'https://claude.ai/code', '6bb75037-d3cb-4998-af75-b5b1b22837a1', '--resume session_01Abc'])(
    'refuses %s', (text) => { expect(parseCloudSessionRef(text)).toBeNull(); });
});
