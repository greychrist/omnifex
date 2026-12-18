import { useEffect, useState } from 'react';
import { api, type LimaStatsSnapshot } from '@/lib/api';

export function useLimaStats(): LimaStatsSnapshot | null {
  const [snap, setSnap] = useState<LimaStatsSnapshot | null>(null);
  useEffect(() => {
    let live = true;
    const take = (next: LimaStatsSnapshot): void => {
      if (live) setSnap((prev) => (prev && prev.sampledAt > next.sampledAt ? prev : next));
    };
    const off = api.onLimaStats(take);
    api.limaVmStats().then((s) => { if (s) take(s); }).catch(() => {});
    return () => { live = false; off(); };
  }, []);
  return snap;
}
