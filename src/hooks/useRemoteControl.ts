import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { REMOTE_CONTROL_OFF, parseRemoteControlState, type RemoteControlState } from '@/lib/remoteControl';

export function useRemoteControl(tabId: string) {
  const [state, setState] = useState<RemoteControlState>(REMOTE_CONTROL_OFF);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const unlisten = window.electronAPI.onEvent(`session-remote-control:${tabId}`, (payload: unknown) => {
      setState(parseRemoteControlState(payload));
    });
    api.sessionGetRemoteControl(tabId)
      .then((s) => { if (live && s) setState(parseRemoteControlState(s)); })
      .catch(() => {});
    return () => { live = false; unlisten(); };
  }, [tabId]);

  const toggle = useCallback(async (enabled: boolean): Promise<void> => {
    setBusy(true);
    try {
      const next = await api.sessionSetRemoteControl(tabId, enabled);
      if (next) setState(parseRemoteControlState(next));
    } catch (err) {
      setState({
        ...REMOTE_CONTROL_OFF,
        wanted: enabled,
        status: 'error',
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  }, [tabId]);

  return { state, busy, toggle };
}
