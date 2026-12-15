import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { api, type LimaContainerInsight } from '@/lib/api';
import { platform } from '@/lib/platform';
import { HeaderLabel } from './HeaderLabel';

interface LimaContainerInsideProps {
  vmName: string;
  containerId: string;
  state: string;
  open: boolean;
  onToggle(): void;
}

const OS_UNAVAILABLE: Record<'not-running' | 'unreadable', string> = {
  'not-running': '— start the container to read it',
  unreadable: '— unknown (image has no /etc/os-release reader)',
};

function Missing({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="text-muted-foreground">{children}</span>;
}

function sourceLabel(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

export const LimaContainerInside: React.FC<LimaContainerInsideProps> = ({ vmName, containerId, state, open, onToggle }) => {
  const [info, setInfo] = useState<LimaContainerInsight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setInfo(await api.limaInspectContainer(vmName, containerId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [vmName, containerId]);

  useEffect(() => {
    if (open) void load();
  }, [open, state, load]);

  const about = info?.about;
  const source = about?.source ?? null;
  const extras = about ? [about.license, about.version ? `v${about.version}` : null].filter(Boolean).join(' · ') : '';

  return (
    <div className="border-t border-border/50">
      <div className="flex items-center pl-1 pr-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex-1 h-7 px-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-left hover:text-foreground"
        >
          {open ? <ChevronDown className="h-3 w-3 text-muted-foreground" /> : <ChevronRight className="h-3 w-3 text-muted-foreground" />}
          What's inside
        </button>
        {open && loading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
        {open && !loading && info?.running && (
          <button
            type="button"
            aria-label="Refresh what's inside"
            title="Refresh"
            onClick={() => void load()}
            className="h-6 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        )}
      </div>

      {open && error && <div className="px-3 pb-2 text-[11px] text-red-400 font-mono break-all">{error}</div>}

      {open && info && (
        <div className="pl-6 pr-3 pb-2 flex flex-col gap-2 text-[11px]">
          <div className="grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-0.5 items-baseline">
            <HeaderLabel>About</HeaderLabel>
            <div className="min-w-0 flex flex-col">
              {about?.description ? <span>{about.description}</span> : <Missing>— no description in image</Missing>}
              {(source || extras) && (
                <span className="text-muted-foreground">
                  {source && (
                    <a
                      href={source}
                      onClick={(e) => {
                        e.preventDefault();
                        platform.openExternal(source).catch((err: unknown) => { console.error('[lima-inside]', err); });
                      }}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      {sourceLabel(source)} ↗
                    </a>
                  )}
                  {source && extras && ' · '}
                  {extras}
                </span>
              )}
            </div>
            <HeaderLabel>OS</HeaderLabel>
            <span className="min-w-0">
              {info.os ?? <Missing>{OS_UNAVAILABLE[info.osUnavailable ?? 'unreadable']}</Missing>}
              {info.platform && <span className="text-muted-foreground"> · {info.platform}</span>}
            </span>
            <HeaderLabel>Built</HeaderLabel>
            <span>{info.built ? info.built.slice(0, 10) : <Missing>— unknown</Missing>}</span>
            <HeaderLabel>Starts</HeaderLabel>
            <span className="font-mono break-all min-w-0">{info.starts ?? <Missing>— not set in image</Missing>}</span>
            {!info.running && (
              <>
                <HeaderLabel>Processes</HeaderLabel>
                <Missing>— not running</Missing>
              </>
            )}
            {info.running && !info.processes && (
              <>
                <HeaderLabel>Processes</HeaderLabel>
                <Missing>— could not list processes</Missing>
              </>
            )}
          </div>

          {info.running && info.processes && (
            <div>
              <HeaderLabel>Processes</HeaderLabel>
              <ul className="mt-1 rounded border border-border/60 overflow-hidden">
                {info.processes.map((p, i) => (
                  <li
                    key={p.name}
                    className={`grid grid-cols-[7rem_2rem_1fr] gap-2 items-baseline px-2 py-1 font-mono ${i % 2 ? 'bg-muted/30' : ''}`}
                  >
                    <span className="font-medium truncate">{p.name}</span>
                    <span className="text-muted-foreground">{p.count > 1 ? `×${p.count}` : ''}</span>
                    <span className="text-muted-foreground truncate min-w-0" title={p.command}>{p.args}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
