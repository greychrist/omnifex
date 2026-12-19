export interface RemoteControlState {
  wanted: boolean;
  status: 'off' | 'connecting' | 'on' | 'error';
  sessionUrl: string | null;
  errorCode: string | null;
  error: string | null;
  /** Warnings the CLI printed about Remote Control, in its own words. */
  notices: string[];
}

export const REMOTE_CONTROL_OFF: RemoteControlState = {
  wanted: false,
  status: 'off',
  sessionUrl: null,
  errorCode: null,
  error: null,
  notices: [],
};

const LABELS: Record<RemoteControlState['status'], string> = {
  off: 'off',
  connecting: 'connecting',
  on: 'on',
  error: 'failed',
};

export function remoteControlLabel(status: RemoteControlState['status']): string {
  return LABELS[status];
}

const NOT_AVAILABLE = 'Remote Control is not available for this account.';

const REASONS: Record<string, string> = {
  remote_control_auth: 'This account is signed out of claude.ai. Sign in again, then turn it on.',
  remote_control_policy_disabled: "Your organization's policy turns Remote Control off. An owner can allow it in claude.ai admin settings.",
  remote_control_ended_elsewhere: 'The claude.ai session was ended from somewhere else. Turn it on again for a new one.',
  remote_control_below_floor: 'This Claude CLI is too old for Remote Control. Update it, then restart the session.',
  remote_control_gate_off: NOT_AVAILABLE,
  remote_control_flags_disabled: NOT_AVAILABLE,
  remote_control_flags_unreachable: NOT_AVAILABLE,
  bridge_failed: 'The connection to claude.ai failed. Turn it off and on to try again.',
  bridge_disconnected: 'The connection to claude.ai dropped. Turn it off and on to try again.',
};

export function remoteControlReason(state: RemoteControlState): string | null {
  if (state.status !== 'error') return null;
  return (state.errorCode && REASONS[state.errorCode]) || state.error || 'Remote Control could not be turned on.';
}

const STATUSES: ReadonlySet<string> = new Set(['off', 'connecting', 'on', 'error']);

export function parseRemoteControlState(raw: unknown): RemoteControlState {
  if (!raw || typeof raw !== 'object') return REMOTE_CONTROL_OFF;
  const r = raw as Record<string, unknown>;
  if (typeof r.status !== 'string' || !STATUSES.has(r.status)) return REMOTE_CONTROL_OFF;
  const url = typeof r.sessionUrl === 'string' && r.sessionUrl.startsWith('https://') ? r.sessionUrl : null;
  return {
    wanted: r.wanted === true,
    status: r.status as RemoteControlState['status'],
    sessionUrl: url,
    errorCode: typeof r.errorCode === 'string' ? r.errorCode : null,
    error: typeof r.error === 'string' ? r.error : null,
    notices: Array.isArray(r.notices) ? r.notices.filter((n): n is string => typeof n === 'string') : [],
  };
}

/** The CLI's line without its `[bridge]` / `[bridge:<part>]` tag. */
export function remoteControlNoticeText(line: string): string {
  return line.replace(/^\[bridge[^\]]*\]\s*/, '');
}
