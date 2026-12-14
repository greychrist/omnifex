import { create } from 'zustand';

interface RemotePromptsState {
  uuids: Record<string, true>;
  add(uuids: readonly string[]): void;
}

export const useRemotePromptsStore = create<RemotePromptsState>((set) => ({
  uuids: {},
  add: (uuids) => {
    set((s) => {
      const fresh = uuids.filter((u) => !(u in s.uuids));
      if (fresh.length === 0) return s;
      const next = { ...s.uuids };
      for (const u of fresh) next[u] = true;
      return { uuids: next };
    });
  },
}));

export function useIsRemotePrompt(uuid: string | null): boolean {
  return useRemotePromptsStore((s) => uuid !== null && uuid in s.uuids);
}
