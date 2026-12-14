import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useRemotePromptsStore } from '@/stores/remotePromptsStore';

export function useRemotePrompts(tabId: string, sessionId: string | null): void {
  useEffect(() => {
    const { add } = useRemotePromptsStore.getState();
    return window.electronAPI.onEvent(`session-remote-prompt:${tabId}`, (payload: unknown) => {
      const uuid = (payload as { uuid?: unknown } | null)?.uuid;
      if (typeof uuid === 'string' && uuid !== '') add([uuid]);
    });
  }, [tabId]);

  useEffect(() => {
    if (!sessionId) return;
    let live = true;
    api.sessionGetRemotePrompts(sessionId)
      .then((uuids) => { if (live && Array.isArray(uuids)) useRemotePromptsStore.getState().add(uuids); })
      .catch(() => {});
    return () => { live = false; };
  }, [sessionId]);
}
