/** Shared by the daemon service and the renderer: shapes, and the one place a pasted link is read. */

export type CloudSessionStatus = 'working' | 'needs_you' | 'ready';

export interface CloudRepository {
  owner: string;
  name: string;
}

export interface CloudPickup {
  sessionId: string;
  projectPath: string;
  projectId: string;
}

export interface CloudSession {
  id: string;
  title: string;
  detail: string | null;
  status: CloudSessionStatus;
  repository: CloudRepository | null;
  branch: string | null;
  lastActivityAt: string | null;
  pickedUp: CloudPickup | null;
}

export interface CloudAccountSessions {
  account: string;
  configDir: string;
  sessions: CloudSession[];
  /** The CLI's own reason, when this account could not list. */
  unavailable: string | null;
}

export interface CloudPickupResult extends CloudPickup {
  /** Why the original is still open, when archiving it was asked for. */
  archiveError: string | null;
}

export interface FoundCloudSession {
  account: string;
  configDir: string;
  session: CloudSession;
}

export interface CloudFolder {
  path: string;
  matches: boolean;
}

export interface CloudFolderCheck {
  branch: string | null;
  /** Tracked changes only: the CLI's teleport refuses those and ignores untracked files. */
  changes: { path: string; status: string }[];
  /** Whether the session's branch is on origin; null when not asked or not reachable. */
  branchPushed: boolean | null;
}

export function parseCloudSessionRef(text: string): string | null {
  return /(?:^|\/)((?:session|cse)_[A-Za-z0-9]+)(?:[/?#]|$)/.exec(text.trim())?.[1] ?? null;
}
