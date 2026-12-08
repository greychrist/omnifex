import { useEffect, useState } from 'react';
import { api, type EffortPolicy } from '@/lib/api';
import { EFFORT_LEVELS, type EffortLevel } from '@/components/ControlBar';

export const NO_EFFORT_POLICY: EffortPolicy = { locked: null, max: null };

const RANK: EffortLevel[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const rank = (l: EffortLevel) => RANK.indexOf(l);
const lower = (a: EffortLevel, b: EffortLevel | null) => (b && rank(b) < rank(a) ? b : a);
export const effortNameOf = (l: string): string => EFFORT_LEVELS.find((e) => e.id === l)?.name ?? l;

export function effectiveEffort(effort: EffortLevel, policy: EffortPolicy): { level: EffortLevel; reason: 'locked' | 'capped' | null } {
  if (policy.locked) return { level: lower(policy.locked, policy.max), reason: 'locked' };
  if (policy.max && effort !== 'auto' && rank(effort) > rank(policy.max)) return { level: policy.max, reason: 'capped' };
  return { level: effort, reason: null };
}

export function effortAllowed(level: EffortLevel, policy: EffortPolicy): boolean {
  if (policy.locked) return false;
  return !policy.max || level === 'auto' || rank(level) <= rank(policy.max);
}

export function effortPolicyNote(policy: EffortPolicy): string | null {
  if (policy.locked) return `Your organization locked effort at ${effortNameOf(lower(policy.locked, policy.max))}.`;
  if (policy.max) return `Settings cap effort at ${effortNameOf(policy.max)}.`;
  return null;
}

export function useEffortPolicy(configDir: string | undefined): EffortPolicy {
  const [policy, setPolicy] = useState<EffortPolicy>(NO_EFFORT_POLICY);
  useEffect(() => {
    if (!configDir) { setPolicy(NO_EFFORT_POLICY); return; }
    let cancelled = false;
    api.getEffortPolicy(configDir)
      .then((p) => { if (!cancelled) setPolicy(p); })
      .catch(() => { if (!cancelled) setPolicy(NO_EFFORT_POLICY); });
    return () => { cancelled = true; };
  }, [configDir]);
  return policy;
}
