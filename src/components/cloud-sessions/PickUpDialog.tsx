import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CloudDownload, RefreshCw } from 'lucide-react';
import { AccountBadge } from '@/components/AccountBadge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import type { CloudFolder, CloudFolderCheck, CloudPickup, CloudPickupResult, FoundCloudSession } from '@/lib/cloudSessions';
import { logAndForget } from '@/lib/fireAndLog';
import { platform } from '@/lib/platform';

interface Props {
  target: FoundCloudSession;
  isFolderOpen?: (path: string) => boolean;
  onClose: () => void;
  onPickedUp: (picked: CloudPickup) => void;
}

const MAX_CHANGES = 6;
const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const tildePath = (path: string): string => path.replace(/^\/Users\/[^/]+/, '~');

const Warning: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-start gap-2.5 rounded-md bg-amber-500/15 px-3 py-2.5 text-xs">
    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
    <div className="min-w-0">{children}</div>
  </div>
);

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex gap-4 border-b border-border/50 px-3 py-2 text-xs last:border-b-0">
    <div className="w-14 shrink-0 text-muted-foreground">{label}</div>
    <div className="min-w-0 flex-1 break-all">{children}</div>
  </div>
);

export const PickUpDialog: React.FC<Props> = ({ target, isFolderOpen, onClose, onPickedUp }) => {
  const { account, configDir, session } = target;
  const { repository, branch: sessionBranch } = session;
  const [acceptedWorking, setAcceptedWorking] = useState(session.status !== 'working');
  const [folders, setFolders] = useState<CloudFolder[] | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [check, setCheck] = useState<CloudFolderCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Null until the user decides, so the default can follow the branch check. */
  const [archiveChoice, setArchiveChoice] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<CloudPickupResult | null>(null);
  const checking = useRef<string | null>(null);

  const choose = useCallback(async (path: string) => {
    checking.current = path;
    setFolder(path);
    setCheck(null);
    setError(null);
    try {
      const result = await api.checkCloudSessionFolder(path, sessionBranch);
      if (checking.current === path) setCheck(result);
    } catch (err) {
      if (checking.current === path) setError(messageOf(err));
    }
  }, [sessionBranch]);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const found = await api.cloudSessionFolders(configDir, repository);
        if (!live) return;
        const usable = repository ? found.filter((f) => f.matches) : found;
        setFolders(usable);
        if (repository && usable.length > 0) await choose(usable[0].path);
      } catch (err) {
        if (live) setError(messageOf(err));
      }
    };
    logAndForget('cloud-sessions:folders', load());
    return () => { live = false; };
  }, [configDir, repository, choose]);

  const chooseOther = async () => {
    const paths = await window.electronAPI.showOpenDialog({
      properties: ['openDirectory'], title: 'Select Folder', defaultPath: await api.getHomeDirectory(),
    }) as string[] | null;
    const picked = paths?.[0];
    if (!picked) return;
    setFolders((prev) => (prev?.some((f) => f.path === picked) ? prev : [{ path: picked, matches: false }, ...(prev ?? [])]));
    await choose(picked);
  };

  const pushed = check?.branchPushed ?? null;
  const branchArrives = repository === null || pushed === true;
  const archive = archiveChoice ?? (session.status !== 'working' && branchArrives);

  const pickUp = async () => {
    if (!folder) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.pickUpCloudSession({
        configDir, cloudSessionId: session.id, projectPath: folder, title: session.title,
        archive, expectedBranch: check?.branchPushed ? sessionBranch : null,
      });
      if (result.archiveError) {
        setPicked(result);
        setBusy(false);
        return;
      }
      onPickedUp(result);
      onClose();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  const dirty = check !== null && check.changes.length > 0;
  const switches = repository !== null && check !== null && pushed !== false && check.branch !== sessionBranch;
  const missing = repository !== null && folders !== null && folders.length === 0;
  const listFolders = folders !== null && (repository === null || folders.length > 1);

  const title = picked ? 'Picked up, but the original is still open'
    : !acceptedWorking ? 'Claude is still working on this'
    : missing ? `${repository.name} isn’t on this Mac`
      : dirty ? 'Commit or stash your changes first'
        : repository === null ? 'Choose a folder for this session'
          : 'Pick up on this Mac';

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {session.title}{repository === null && acceptedWorking ? '. This cloud session has no repository.' : ''}
          </DialogDescription>
        </DialogHeader>

        {picked ? (
          <Warning>{picked.archiveError} You can archive it on claude.ai.</Warning>
        ) : !acceptedWorking ? (
          <Warning>A copy made now will miss whatever the cloud session does next, including commits it hasn’t pushed.</Warning>
        ) : missing ? (
          <p className="text-xs text-muted-foreground">
            No project on this account is a checkout of <span className="font-mono">{repository.owner}/{repository.name}</span>.
            {' '}Clone it, open it as a project, then pick the session up again.
          </p>
        ) : (
          <>
            {folders === null && !error && <div aria-busy="true" className="h-24 animate-pulse rounded-md bg-muted" />}
            {listFolders && (
              <div role="radiogroup" aria-label="Folder" className="max-h-52 overflow-y-auto rounded-md border border-border bg-card">
                {folders.length === 0 && <p className="px-3 py-2 text-xs text-muted-foreground">No project folders on this account.</p>}
                {folders.map((f) => (
                  <label key={f.path} className="flex cursor-pointer items-center gap-3 border-b border-border/50 px-3 py-2 last:border-b-0 hover:bg-accent/40">
                    <input
                      type="radio"
                      name="cloud-session-folder"
                      checked={folder === f.path}
                      disabled={busy}
                      onChange={() => { logAndForget('cloud-sessions:check', choose(f.path)); }}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{f.path.split('/').pop()}</span>
                      <span className="block break-all font-mono text-[11px] text-muted-foreground">{tildePath(f.path)}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {folders !== null && (
              <div className="rounded-md border border-border bg-card">
                {!listFolders && folder && <Fact label="Folder"><span className="font-mono">{tildePath(folder)}</span></Fact>}
                {switches && (
                  <Fact label="Branch">
                    <span className="font-mono">{check.branch ?? 'no branch'}</span>
                    <span className="text-muted-foreground"> switches to </span>
                    <span className="font-mono">{session.branch ?? 'the session’s branch'}</span>
                  </Fact>
                )}
                {pushed === false && (
                  <Fact label="Branch">
                    <span className="text-muted-foreground">stays on </span>
                    <span className="font-mono">{check?.branch ?? 'the current commit'}</span>
                  </Fact>
                )}
                <Fact label="Account"><AccountBadge name={account} size="sm" /></Fact>
              </div>
            )}
            {dirty && (
              <div className="rounded-md border border-border bg-card">
                {check.changes.slice(0, MAX_CHANGES).map((c) => (
                  <div key={c.path} className="flex gap-3 border-b border-border/50 px-3 py-1.5 font-mono text-[11px] last:border-b-0">
                    <span className="w-14 shrink-0 text-muted-foreground">{c.status}</span>
                    <span className="min-w-0 break-all">{c.path}</span>
                  </div>
                ))}
                {check.changes.length > MAX_CHANGES && (
                  <div className="px-3 py-1.5 text-[11px] text-muted-foreground">and {check.changes.length - MAX_CHANGES} more</div>
                )}
              </div>
            )}
            {repository && !dirty && pushed === false && (
              <Warning>
                <span className="font-mono">{sessionBranch}</span> isn’t on the remote. Any code changes that exist only in the cloud won’t come across.
              </Warning>
            )}
            {repository && !dirty && check !== null && pushed === null && (
              <Warning>Couldn’t check whether the session’s branch is on the remote. If it isn’t, its code changes won’t come across.</Warning>
            )}
            {switches && !dirty && folder && isFolderOpen?.(folder) && (
              <Warning>Another open session here will switch branches too.</Warning>
            )}
            <p className="text-xs text-muted-foreground">
              {dirty
                ? 'Claude Code won’t pick up a session over uncommitted changes. OmniFex leaves them alone.'
                : 'You get a copy. New work here won’t show in the cloud session.'}
            </p>
            {!dirty && (
              <label className="inline-flex w-fit cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={archive} disabled={busy} onChange={(e) => { setArchiveChoice(e.target.checked); }} />
                Archive the original on claude.ai
              </label>
            )}
          </>
        )}
        {error && <p role="alert" className="whitespace-pre-line break-words text-xs text-destructive">{error}</p>}

        <DialogFooter>
          {picked ? (
            <Button onClick={() => { onPickedUp(picked); onClose(); }}>Open session</Button>
          ) : !acceptedWorking ? (
            <>
              <Button variant="outline" onClick={() => { setAcceptedWorking(true); }}>Pick up anyway</Button>
              <Button onClick={onClose}>Wait for it to finish</Button>
            </>
          ) : (
            <>
              {repository === null && platform.isDesktop && (
                <Button variant="outline" className="sm:mr-auto" disabled={busy} onClick={() => { logAndForget('cloud-sessions:other-folder', chooseOther()); }}>
                  Other folder…
                </Button>
              )}
              <Button variant="outline" disabled={busy} onClick={onClose}>{missing ? 'Close' : 'Cancel'}</Button>
              {dirty && folder ? (
                <Button className="gap-2" onClick={() => { logAndForget('cloud-sessions:check', choose(folder)); }}>
                  <RefreshCw className="h-4 w-4" />Check again
                </Button>
              ) : !missing && (
                <Button className="gap-2" disabled={busy || check === null} onClick={() => { logAndForget('cloud-sessions:pick-up', pickUp()); }}>
                  <CloudDownload className="h-4 w-4" />{busy ? 'Picking up…' : 'Pick up'}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
