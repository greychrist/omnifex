import { describe, it, expect } from 'vitest';
import { REMOTE_CONTROL_OFF, remoteControlLabel, remoteControlReason, parseRemoteControlState } from '@/lib/remoteControl';

describe('remoteControlLabel', () => {
  it('names each status in a word', () => {
    expect(remoteControlLabel('off')).toBe('off');
    expect(remoteControlLabel('connecting')).toBe('connecting');
    expect(remoteControlLabel('on')).toBe('on');
    expect(remoteControlLabel('error')).toBe('failed');
  });
});

describe('remoteControlReason', () => {
  const failed = (errorCode: string | null, error: string | null = 'cli text') =>
    remoteControlReason({ ...REMOTE_CONTROL_OFF, wanted: true, status: 'error', errorCode, error });

  it('has nothing to say unless it failed', () => {
    expect(remoteControlReason(REMOTE_CONTROL_OFF)).toBeNull();
    expect(remoteControlReason({ ...REMOTE_CONTROL_OFF, wanted: true, status: 'on' })).toBeNull();
  });

  it('says what to do for the codes a person can act on', () => {
    expect(failed('remote_control_auth')).toMatch(/sign in/i);
    expect(failed('remote_control_policy_disabled')).toMatch(/organization/i);
    expect(failed('remote_control_ended_elsewhere')).toMatch(/ended/i);
    expect(failed('remote_control_below_floor')).toMatch(/update/i);
    expect(failed('bridge_failed')).toMatch(/connection/i);
  });

  it('treats the rollout-gate codes as one answer: not available for this account', () => {
    for (const code of ['remote_control_gate_off', 'remote_control_flags_disabled', 'remote_control_flags_unreachable']) {
      expect(failed(code)).toMatch(/not available/i);
    }
  });

  it("falls back to the CLI's own words for a code it does not know, and to a plain line with none", () => {
    expect(failed('remote_control_brand_new')).toBe('cli text');
    expect(failed(null, null)).toBe('Remote Control could not be turned on.');
  });
});

describe('parseRemoteControlState', () => {
  it('accepts a well-formed state', () => {
    const s = { wanted: true, status: 'on', sessionUrl: 'https://claude.ai/code/session_1', errorCode: null, error: null };
    expect(parseRemoteControlState(s)).toEqual(s);
  });

  it('reads anything else as off', () => {
    expect(parseRemoteControlState(null)).toEqual(REMOTE_CONTROL_OFF);
    expect(parseRemoteControlState({ status: 'weird' })).toEqual(REMOTE_CONTROL_OFF);
  });

  it('drops a link that is not https', () => {
    const s = { wanted: true, status: 'on', sessionUrl: 'javascript:alert(1)', errorCode: null, error: null };
    expect(parseRemoteControlState(s).sessionUrl).toBeNull();
  });
});
