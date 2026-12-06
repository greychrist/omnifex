import { useCallback, useMemo, useState } from 'react';
import { withLocalStops, type Subagent } from '@/lib/subagentStreams';

export function useAcceptedStops(send: (taskId: string) => Promise<void>) {
  const [stopped, setStopped] = useState<ReadonlySet<string>>(() => new Set());
  const stopTask = useCallback(async (taskId: string) => {
    await send(taskId);
    setStopped((prev) => new Set(prev).add(taskId));
  }, [send]);
  const apply = useCallback((subs: Subagent[]) => withLocalStops(subs, stopped), [stopped]);
  return useMemo(() => ({ stopTask, apply }), [stopTask, apply]);
}
