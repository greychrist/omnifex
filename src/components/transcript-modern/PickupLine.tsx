import { CloudDownload, ExternalLink } from 'lucide-react';

export function PickupLine({ at, url }: { at: string | null; url: string | null }) {
  const time = at ? new Date(at) : null;
  const rule = <span aria-hidden className="h-px min-w-6 flex-1 bg-foreground/20" />;
  return (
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
}
