import { useEffect, useState } from "react";

export function usePermissionQueueSize(tabId: string): number {
  const [size, setSize] = useState(0);
  useEffect(() => {
    return window.electronAPI.onEvent(`permission-queue:${tabId}`, (payload: unknown) => {
      const waiting = (payload as { waiting?: unknown } | null)?.waiting;
      setSize(typeof waiting === "number" ? waiting : 0);
    });
  }, [tabId]);
  return size;
}
