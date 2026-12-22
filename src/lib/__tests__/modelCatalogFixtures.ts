import type { SessionModelInfo } from '@/lib/api';

const entry = (value: string, resolvedModel: string, displayName: string, description: string): SessionModelInfo =>
  ({ value, resolvedModel, displayName, description });

/** CLI 2.1.355, Enterprise: the organization's default is older than the newest Opus. */
export const WORK_CATALOG: SessionModelInfo[] = [
  entry('default', 'claude-opus-5-5', 'Default (recommended)', 'Opus 5.5 · Org default'),
  entry('opus', 'claude-opus-5-6', 'Opus 5.6', 'For complex work and everyday tasks'),
  entry('claude-opus-5-5', 'claude-opus-5-5', 'Opus 5.5', 'For complex work and everyday tasks · Org default'),
  entry('sonnet', 'claude-sonnet-5-5', 'Sonnet 5.5', 'Most efficient for simpler tasks'),
  entry('claude-sonnet-5', 'claude-sonnet-5', 'Sonnet 5', 'Most efficient for everyday tasks'),
  entry('fable', 'claude-fable-5-2', 'Fable 5.2', 'For your toughest challenges'),
  entry('haiku', 'claude-haiku-5-5', 'Haiku 5.5', 'Fastest for quick answers'),
  entry('claude-haiku-4-5-20251001', 'claude-haiku-4-5-20251001', 'Haiku 4.5', 'Fastest for quick answers'),
];

/** CLI 2.1.355, Max. */
export const PERSONAL_CATALOG: SessionModelInfo[] = [
  entry('default', 'claude-opus-5-6', 'Default (recommended)', 'Opus 5.6 · For complex work and everyday tasks'),
  entry('opus', 'claude-opus-5-6', 'Opus 5.6', 'For complex work and everyday tasks'),
  entry('fable', 'claude-fable-5-2', 'Fable 5.2', 'For your toughest challenges'),
  entry('sonnet', 'claude-sonnet-5-6', 'Sonnet 5.6', 'Most efficient for simpler tasks'),
  entry('haiku', 'claude-haiku-5-5', 'Haiku 5.5', 'Fastest for quick answers'),
  entry('claude-opus-5-5', 'claude-opus-5-5', 'Opus 5.5', 'For complex work and everyday tasks'),
  entry('claude-sonnet-5-5', 'claude-sonnet-5-5', 'Sonnet 5.5', 'Most efficient for simpler tasks'),
];
