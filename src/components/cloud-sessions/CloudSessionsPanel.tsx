import React, { useState } from 'react';
import { AlertTriangle, Cloud, CloudDownload, Link, RefreshCw } from 'lucide-react';
import { AccountBadge } from '@/components/AccountBadge';
import { Button } from '@/components/ui/button';
import type { CloudSessionsState } from '@/hooks/useCloudSessions';
import type { CloudPickup, CloudSession, CloudSessionStatus, FoundCloudSession } from '@/lib/cloudSessions';
import { fireAndLog } from '@/lib/fireAndLog';
import { formatRelativeTime } from '@/lib/relativeTime';
import { cn } from '@/lib/utils';
import { PasteLinkDialog } from './PasteLinkDialog';
import { PickUpDialog } from './PickUpDialog';

interface Props {
  cloud: CloudSessionsState;
  viewToggle: React.ReactNode;
  isFolderOpen?: (path: string) => boolean;
  onOpen: (picked: CloudPickup) => void;
}

const STATUS: Record<CloudSessionStatus, { label: string; dot: string }> = {
  working: { label: 'Working', dot: 'bg-blue-400' },
  needs_you: { label: 'Needs you', dot: 'bg-amber-500' },
  ready: { label: 'Ready', dot: 'bg-emerald-500' },
};

const whereOf = (s: CloudSession): string =>
  [s.repository?.name ?? 'No repository', s.branch].filter(Boolean).join(' · ');

const activityOf = (s: CloudSession): string => {
  const at = Date.parse(s.lastActivityAt ?? '');
  return Number.isFinite(at) ? formatRelativeTime(at / 1000) : '—';
};

export const CloudSessionsPanel: React.FC<Props> = ({ cloud, viewToggle, isFolderOpen, onOpen }) => {
  const { accounts, loading, error, refresh } = cloud;
  const [showPicked, setShowPicked] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [target, setTarget] = useState<FoundCloudSession | null>(null);

  const all = (accounts ?? [])
    .flatMap(({ account, configDir, sessions }) => sessions.map((session) => ({ account, configDir, session })))
    .sort((a, b) => (b.session.lastActivityAt ?? '').localeCompare(a.session.lastActivityAt ?? ''));
  const rows = all.filter((r) => showPicked || !r.session.pickedUp);
  const refused = (accounts ?? []).filter((a) => a.unavailable !== null);

  const pasteButton = (
    <Button variant="outline" onClick={() => { setPasting(true); }} className="gap-2">
      <Link className="h-4 w-4" />Paste a link
    </Button>
  );
  const refreshButton = (
    <Button variant="outline" onClick={fireAndLog('cloud-sessions:refresh', refresh)} disabled={loading} className="gap-2">
      <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />Refresh
    </Button>
  );

  return (
    <>
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
        {viewToggle}
        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-2 inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={showPicked} onChange={(e) => { setShowPicked(e.target.checked); }} />
            Show picked up
          </label>
          {pasteButton}
          {refreshButton}
        </div>
      </div>
      <p className="mb-3 shrink-0 text-xs text-muted-foreground">
        Started on claude.ai or your phone, and not running on this Mac.
      </p>

      <div className="-mx-2 min-h-0 flex-1 overflow-auto px-2">
        {error && <p className="mb-3 whitespace-pre-line text-xs text-destructive">{error}</p>}
        {refused.map((a) => (
          <div key={a.configDir} role="alert" className="mb-3 flex items-start gap-2.5 rounded-md bg-amber-500/15 px-3 py-2.5 text-xs">
            <AlertTriangle className="mt-1 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-medium"><AccountBadge name={a.account} size="sm" />Can’t list cloud sessions</div>
              <div className="mt-1 break-words text-muted-foreground">{a.unavailable}</div>
            </div>
          </div>
        ))}

        {accounts === null && loading && (
          <div aria-busy="true" data-testid="cloud-sessions-loading" className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded bg-muted" />)}
          </div>
        )}

        {accounts !== null && rows.length === 0 && refused.length < accounts.length && (
          <div className="flex flex-col items-center py-14 text-center">
            <Cloud className="h-7 w-7 text-muted-foreground" />
            <div className="mt-2 font-semibold">No cloud sessions waiting</div>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Start one at claude.ai/code or in the Claude app, then refresh. If it isn’t listed, paste its link.
            </p>
          </div>
        )}

        {rows.length > 0 && (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="border-b border-border/50 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="w-full px-3 py-2 font-medium">Session</th>
                <th scope="col" className="px-3 py-2 font-medium">Account</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">Last activity</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const { session } = row;
                const picked = session.pickedUp;
                const status = STATUS[session.status];
                return (
                  <tr key={session.id} className="border-b border-border/30 align-top hover:bg-accent/40">
                    <th scope="row" className="px-3 py-3 text-left font-normal">
                      <div className="font-semibold">{session.title}</div>
                      {session.detail && <div className="mt-px line-clamp-2 text-xs text-foreground/75">{session.detail}</div>}
                      <div className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{whereOf(session)}</div>
                    </th>
                    <td className="px-3 py-3"><AccountBadge name={row.account} /></td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden className={cn('h-2 w-2 rounded-full', picked ? 'bg-muted-foreground' : status.dot)} />
                        {picked ? 'On this Mac' : status.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-xs tabular-nums text-muted-foreground">{activityOf(session)}</td>
                    <td className="px-3 py-2 text-right">
                      {picked ? (
                        <Button variant="outline" onClick={() => { onOpen(picked); }}>
                          Open
                        </Button>
                      ) : (
                        <Button variant="outline" className="gap-2" onClick={() => { setTarget(row); }}>
                          <CloudDownload className="h-4 w-4" />Pick up here
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <PasteLinkDialog
        open={pasting}
        onOpenChange={setPasting}
        onFound={(found) => {
          setPasting(false);
          const picked = found.session.pickedUp;
          if (picked) onOpen(picked);
          else setTarget(found);
        }}
      />
      {target && (
        <PickUpDialog
          key={target.session.id}
          target={target}
          isFolderOpen={isFolderOpen}
          onClose={() => { setTarget(null); }}
          onPickedUp={onOpen}
        />
      )}
    </>
  );
};
