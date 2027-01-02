import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileWarning, FolderOpen, MessageSquare, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { api } from '@/lib/api';
import { fireAndLog } from '@/lib/fireAndLog';
import { loadGuard } from '@/lib/pages/loadGuard';
import { PAGE_SANDBOX, buildPageDocument, pageHasScripts } from '@/lib/pages/pageFrame';
import type { PageContent, PageSession } from '@/lib/pages/types';
import { platform } from '@/lib/platform';
import { getSignInBrowser } from '@/lib/signInBrowser';
import { cn } from '@/lib/utils';

const PROBLEM_TEXT: Record<NonNullable<PageContent['problem']> | 'unknown', string> = {
  missing: 'The file is missing.',
  empty: 'The file is empty.',
  'too-large': 'The file is over the 10 MB limit.',
  'not-allowed': 'The file cannot be read.',
  unknown: 'OmniFex no longer knows this page. Ask Claude to show it again.',
};

/** How long the window must stay responsive after a load before the page is trusted to open by itself. */
const TRUST_AFTER_MS = 3000;

function BarButton({ label, text, hint, icon: Icon, spin, disabled, onClick }: {
  label: string;
  text: string;
  hint?: string;
  icon: LucideIcon;
  spin?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      className="h-auto min-w-14 shrink-0 flex-col gap-1 px-2 py-1 text-[11px] font-normal leading-none text-muted-foreground"
      aria-label={label}
      title={hint ?? label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon className={cn('size-5', spin && 'animate-spin')} />
      {text}
    </Button>
  );
}

function goToSession({ id, projectPath }: PageSession): void {
  window.dispatchEvent(new CustomEvent('open-session-in-tab', {
    detail: {
      session: {
        id,
        project_id: projectPath.replace(/[^a-zA-Z0-9]/g, '-'),
        project_path: projectPath,
        created_at: Math.floor(Date.now() / 1000),
      },
    },
  }));
}

export interface PageTabProps {
  pageId: string;
  title: string;
  isActive: boolean;
  onUpdated: () => void;
  onSeen: () => void;
}

export const PageTab: React.FC<PageTabProps> = ({ pageId, title, isActive, onUpdated, onSeen }) => {
  const [stuck, setStuck] = useState(() => loadGuard.wasStuck(pageId));
  const [opened, setOpened] = useState(isActive);
  const [html, setHtml] = useState<string | null>(null);
  const [file, setFile] = useState<Pick<PageContent, 'location' | 'path' | 'session' | 'configDir'> | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const [problem, setProblem] = useState<keyof typeof PROBLEM_TEXT | null>(null);
  const live = opened && !stuck;
  const scripts = platform.containsPageScripts;

  const latest = useRef({ html, isActive, onUpdated, onSeen });
  useLayoutEffect(() => { latest.current = { html, isActive, onUpdated, onSeen }; });
  const request = useRef(0);

  useEffect(() => {
    if (!isActive) return;
    setOpened(true);
    latest.current.onSeen();
  }, [isActive]);

  const load = useCallback(async (rerun = false) => {
    const mine = ++request.current;
    const content = await api.pagesGet(pageId);
    if (mine !== request.current) return;
    setProblem(content ? content.problem : 'unknown');
    if (content) setFile(content);
    const next = content?.html ?? null;
    const { html: shown, isActive: active } = latest.current;
    if (next === null) return;
    if (next === shown) {
      if (!rerun || !frame.current) return;
      loadGuard.begin(pageId);
      // Setting it again reloads the frame, even to the same text, and keeps the scroll position a new frame would lose.
      // eslint-disable-next-line no-self-assign -- the setter is the point
      frame.current.srcdoc = frame.current.srcdoc;
      return;
    }
    loadGuard.begin(pageId);
    setHtml(next);
    if (shown !== null && !active) latest.current.onUpdated();
  }, [pageId]);

  useEffect(() => {
    if (!live) return;
    const reload = fireAndLog('page-tab:load', () => load());
    reload();
    const offs = ['page-changed', 'page-shown'].map((channel) =>
      window.electronAPI.onEvent(channel, (payload: unknown) => {
        const event = payload as { id?: string; page?: { id: string } };
        if ((event.id ?? event.page?.id) === pageId) reload();
      }));
    const offState = window.__omnifexRemote?.client?.onStateChange((state) => { if (state === 'connected') reload(); });
    return () => {
      offs.forEach((off) => { off(); });
      offState?.();
    };
  }, [live, load, pageId]);

  const trust = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    // A window that is leaving, or closing this tab, can still run this; a frozen one cannot.
    const leaving = (): void => { loadGuard.clear(pageId); };
    window.addEventListener('pagehide', leaving);
    return () => {
      window.removeEventListener('pagehide', leaving);
      clearTimeout(trust.current);
      leaving();
    };
  }, [pageId]);
  const onLoad = (): void => {
    clearTimeout(trust.current);
    trust.current = setTimeout(() => { loadGuard.clear(pageId); }, TRUST_AFTER_MS);
  };

  const refresh = async (): Promise<void> => {
    setRefreshing(true);
    try {
      await load(true);
    } finally {
      setRefreshing(false);
    }
  };

  const fileStart = (file?.location.lastIndexOf('/') ?? -1) + 1;

  const doc = useMemo(() => (html === null ? null : buildPageDocument(html, { scripts })), [html, scripts]);

  if (stuck) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-muted-foreground">
        <TriangleAlert className="size-6 text-amber-500" />
        <p>This page did not finish loading last time, so OmniFex is not opening it by itself.</p>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground"
          onClick={() => { loadGuard.clear(pageId); setStuck(false); }}
        >
          Load it
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-2 py-1.5">
        <BarButton
          label="Refresh page"
          text="Refresh"
          icon={RefreshCw}
          spin={refreshing}
          disabled={refreshing}
          onClick={fireAndLog('page-tab:refresh', refresh)}
        />
        {file && (
          <>
            <div className="flex h-7 min-w-0 flex-1 items-center rounded-md border border-border bg-muted/40 pl-2.5 pr-1">
              <div
                role="group"
                aria-label="File location"
                title={file.location}
                className="flex min-w-0 flex-1 cursor-text select-all items-center font-mono text-xs text-muted-foreground"
              >
                <span className="truncate">{file.location.slice(0, fileStart)}</span>
                <span className="shrink-0 text-foreground">{file.location.slice(fileStart)}</span>
              </div>
              <CopyButton getText={() => file.path} label="Copy path" className="shrink-0" />
            </div>
            {file.session && (
              <BarButton label="Go to session" text="Session" icon={MessageSquare} onClick={() => { if (file.session) goToSession(file.session); }} />
            )}
            {platform.isDesktop && (
              <>
                <BarButton
                  label="Show in Finder"
                  text="Finder"
                  icon={FolderOpen}
                  disabled={problem !== null}
                  onClick={fireAndLog('page-tab:finder', () => platform.revealInFinder(file.path))}
                />
                <BarButton
                  label="Open in browser"
                  text="Browser"
                  hint="Open in browser. There the page can use the internet, so only open one you trust."
                  icon={ExternalLink}
                  disabled={problem !== null}
                  onClick={fireAndLog('page-tab:browser', async () => {
                    await platform.openFileInBrowser(file.path, await getSignInBrowser(file.configDir));
                  })}
                />
              </>
            )}
          </>
        )}
      </div>
      {problem && (
        <div role="status" className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-foreground">
          <FileWarning className="size-3.5 shrink-0 text-amber-500" />
          <span>{PROBLEM_TEXT[problem]}{doc !== null && ' This is the last good version.'}</span>
        </div>
      )}
      {!scripts && html !== null && pageHasScripts(html) && (
        <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
          Scripts are off here for safety, so parts of this page may be missing. Open it in the Mac app to see everything.
        </div>
      )}
      {doc !== null && (
        <iframe
          ref={frame}
          title={title}
          sandbox={PAGE_SANDBOX}
          srcDoc={doc}
          referrerPolicy="no-referrer"
          onLoad={onLoad}
          className="min-h-0 w-full flex-1 border-0 bg-white"
          style={{ colorScheme: 'light' }}
        />
      )}
    </div>
  );
};
