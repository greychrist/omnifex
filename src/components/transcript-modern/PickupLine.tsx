import { AlertTriangle, CloudDownload, ExternalLink } from 'lucide-react';
import type { MissingBranch } from '@/lib/cloudPickup';

export function PickupLine({ at, url, missingBranch }: {
  at: string | null;
  url: string | null;
  missingBranch: MissingBranch | null;
}) {
  const time = at ? new Date(at) : null;
  const rule = <span aria-hidden className="h-px min-w-6 flex-1 bg-foreground/20" />;
  const line = (
    <div data-slot="pickup-line" className="flex items-center gap-3 py-1 text-xs text-muted-foreground">
      {rule}
      <span className="inline-flex flex-wrap items-center justify-center gap-x-2">
        <CloudDownload aria-hidden className="h-4 w-4" />
        <span className="font-medium text-foreground">Picked up from the cloud</span>
        {time && !Number.isNaN(time.getTime()) && (
          <time dateTime={time.toISOString()} title={time.toLocaleString()}>
            {time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </time>
        )}
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground">
            Original on claude.ai<ExternalLink aria-hidden className="h-3 w-3" />
          </a>
        )}
      </span>
      {rule}
    </div>
  );
  if (!missingBranch) return line;
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="w-full">{line}</div>
      <p className="inline-flex items-start gap-1.5 text-xs text-amber-500">
        <AlertTriangle aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Branch <span className="font-mono">{missingBranch.name}</span> didn’t come across
          {missingBranch.stayedOn && <>, so this is still on <span className="font-mono">{missingBranch.stayedOn}</span></>}.
          {' '}Its code changes may be only in the cloud.
        </span>
      </p>
    </div>
  );
}
