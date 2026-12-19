import * as React from 'react';
import { AlertTriangle } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { remoteControlNoticeText } from '@/lib/remoteControl';

export interface RemoteControlNoticeDialogProps {
  /** The CLI's Remote Control warnings for this session, as the daemon holds them. */
  notices: readonly string[];
  /** Every open tab is mounted: only the one in front may open a dialog over the window. */
  active: boolean;
}

export function RemoteControlNoticeDialog({ notices, active }: RemoteControlNoticeDialogProps): React.JSX.Element {
  const [acknowledged, setAcknowledged] = React.useState<ReadonlySet<string>>(() => new Set());
  const [copied, setCopied] = React.useState(false);
  const shown = notices.filter((n) => !acknowledged.has(n));
  const open = active && shown.length > 0;
  // The close animation outlives the acknowledgement: keep the last words on screen until it ends.
  const lastTexts = React.useRef<string[]>([]);
  if (shown.length > 0) lastTexts.current = shown.map(remoteControlNoticeText);
  const texts = lastTexts.current;

  const acknowledge = (): void => {
    setAcknowledged(new Set([...acknowledged, ...shown]));
    setCopied(false);
  };
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(texts.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) acknowledge(); }}>
      <DialogContent hideClose className="max-w-md gap-0 overflow-hidden rounded-2xl p-0">
        <div className="flex flex-col items-center gap-3 px-6 pb-6 pt-7 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
            <AlertTriangle className="size-5" />
          </div>
          <DialogTitle className="text-base font-semibold">Remote Control Problem</DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              {texts.map((t) => (
                <p key={t} className="break-words">{t}</p>
              ))}
            </div>
          </DialogDescription>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-border px-6 py-4">
          <button
            type="button"
            className="h-10 rounded-lg border border-border bg-muted/40 text-sm font-medium hover:bg-muted"
            onClick={() => { void copy(); }}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            className="h-10 rounded-lg bg-amber-500/15 text-sm font-medium text-amber-500 hover:bg-amber-500/25"
            onClick={acknowledge}
          >
            OK
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
