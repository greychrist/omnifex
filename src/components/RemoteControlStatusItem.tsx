import * as React from 'react';
import { MonitorSmartphone } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { Popover } from '@/components/ui/popover';
import { POPOVER_SECTION } from '@/components/ui/popover-list';
import { ReadoutLabel } from '@/components/ui/readout-label';
import { Switch } from '@/components/ui/switch';
import { platform } from '@/lib/platform';
import { remoteControlLabel, remoteControlReason, type RemoteControlState } from '@/lib/remoteControl';
import { cn } from '@/lib/utils';

const STATUS_COLOR: Record<RemoteControlState['status'], string> = {
  off: 'text-red-500',
  connecting: 'text-amber-500',
  on: 'text-emerald-400',
  error: 'text-red-500',
};

export interface RemoteControlStatusItemProps {
  state: RemoteControlState;
  busy: boolean;
  /** False without a live session: the request rides its control channel. */
  canToggle: boolean;
  onToggle: (enabled: boolean) => void | Promise<void>;
}

export function RemoteControlStatusItem({ state, busy, canToggle, onToggle }: RemoteControlStatusItemProps): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  const label = remoteControlLabel(state.status);
  const reason = remoteControlReason(state);
  const url = state.sessionUrl;

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      side="bottom"
      className="w-80"
      trigger={
        <button
          type="button"
          aria-label={`remote control: ${label}`}
          aria-expanded={open}
          title="Reach this session from claude.ai"
          className="flex items-center gap-1 rounded text-emerald-400 hover:bg-muted/60"
        >
          <MonitorSmartphone className="h-3.5 w-3.5" />
          <ReadoutLabel>remote</ReadoutLabel>
          <span
            data-testid="remote-item-status"
            className={cn(STATUS_COLOR[state.status], state.status === 'connecting' && 'animate-pulse')}
          >
            {label}
          </span>
        </button>
      }
      content={
        <div className="flex flex-col gap-3 text-left">
          <div className={cn(POPOVER_SECTION, 'flex items-center justify-between gap-2')}>
            <span>remote control</span>
            <span className={cn('normal-case tracking-normal font-medium', STATUS_COLOR[state.status])}>{label}</span>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-foreground/90">Reach this session from claude.ai</span>
            <Switch
              aria-label="Remote Control"
              checked={state.wanted}
              disabled={busy || !canToggle}
              onCheckedChange={(enabled) => { void onToggle(enabled); }}
            />
          </div>

          {!canToggle && (
            <div data-remote-needs-session className="text-[11px] text-foreground/60">
              Start the session to change this.
            </div>
          )}

          {url && (
            <div className="flex items-center gap-1 text-xs">
              <span data-remote-link className="min-w-0 flex-1 truncate font-mono text-foreground/70" title={url}>
                {url.replace(/^https:\/\//, '')}
              </span>
              <CopyButton getText={() => url} label="Copy link" />
              <Button
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => { void platform.openExternal(url).catch(() => {}); }}
              >
                Open
              </Button>
            </div>
          )}

          {reason && (
            <div data-remote-error className="rounded-md bg-red-500/10 px-2 py-1.5 text-[11px] text-red-500 break-words">
              {reason}
            </div>
          )}

          <div className="text-[11px] text-foreground/60">
            On your phone, open the Claude app and look under Code. The session is listed while it runs here, and
            this turns back on by itself when the session restarts.
          </div>
        </div>
      }
    />
  );
}
