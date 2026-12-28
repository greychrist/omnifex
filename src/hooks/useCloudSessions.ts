import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { CloudAccountSessions } from '@/lib/cloudSessions';
import { logAndForget } from '@/lib/fireAndLog';

export interface CloudSessionsState {
  accounts: CloudAccountSessions[] | null;
  loading: boolean;
  error: string | null;
  /** Null until the first load: unknown, not zero. */
  waiting: number | null;
  refresh: () => Promise<void>;
}

/** Loads when the view opens and on refresh, never on a timer: each load starts one CLI per account. */
export function useCloudSessions(active: boolean): CloudSessionsState {
  const [accounts, setAccounts] = useState<CloudAccountSessions[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const next = await api.listCloudSessions();
      if (request === latest.current) setAccounts(next);
    } catch (err) {
      if (request === latest.current) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) logAndForget('cloud-sessions:load', refresh());
  }, [active, refresh]);

  const waiting = accounts?.reduce((n, a) => n + a.sessions.filter((s) => !s.pickedUp).length, 0) ?? null;
  return { accounts, loading, error, waiting, refresh };
}
