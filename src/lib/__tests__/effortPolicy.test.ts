import { describe, it, expect } from 'vitest';
import { effectiveEffort, effortAllowed, effortPolicyNote } from '@/lib/effortPolicy';

const none = { locked: null, max: null };

describe('effortPolicy', () => {
  it('leaves the pick alone with no policy', () => {
    expect(effectiveEffort('xhigh', none)).toEqual({ level: 'xhigh', reason: null });
    expect(effortAllowed('max', none)).toBe(true);
    expect(effortPolicyNote(none)).toBeNull();
  });

  it('runs the locked level whatever was picked, Auto included', () => {
    const policy = { locked: 'medium' as const, max: null };
    expect(effectiveEffort('xhigh', policy)).toEqual({ level: 'medium', reason: 'locked' });
    expect(effectiveEffort('auto', policy)).toEqual({ level: 'medium', reason: 'locked' });
    expect(effortAllowed('medium', policy)).toBe(false);
    expect(effortPolicyNote(policy)).toBe('Your organization locked effort at Medium.');
  });

  it('lets a lower cap win over a lock', () => {
    expect(effectiveEffort('low', { locked: 'xhigh', max: 'high' })).toEqual({ level: 'high', reason: 'locked' });
  });

  it('clamps picks above the cap and keeps those at or under it', () => {
    const policy = { locked: null, max: 'high' as const };
    expect(effectiveEffort('max', policy)).toEqual({ level: 'high', reason: 'capped' });
    expect(effectiveEffort('medium', policy)).toEqual({ level: 'medium', reason: null });
    expect(effectiveEffort('auto', policy)).toEqual({ level: 'auto', reason: null });
    expect(effortAllowed('xhigh', policy)).toBe(false);
    expect(effortAllowed('high', policy)).toBe(true);
    expect(effortAllowed('auto', policy)).toBe(true);
    expect(effortPolicyNote(policy)).toBe('Settings cap effort at High.');
  });
});
