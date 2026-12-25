import React, { useEffect, useRef, useState } from "react";
import { api, type SessionGitSnapshot } from "@/lib/api";
import { GIT_STATUS_ORDER } from "@/lib/gitStatusStyle";
import { useGitWatchVisibility } from "@/hooks/useGitWatchVisibility";
import { GitDiffView } from "./GitDiffView";

export interface GitDiffTabProps {
  projectPath: string;
  label?: string;
  isActive: boolean;
}

function countsToken(snapshot: SessionGitSnapshot | null): string {
  if (!snapshot) return "";
  return snapshot.repos
    .flatMap((r) => [r.root, ...r.worktrees])
    .map((p) => GIT_STATUS_ORDER.map((k) => p.counts[k]).join(","))
    .join(";");
}

export const GitDiffTab: React.FC<GitDiffTabProps> = ({ projectPath, label, isActive }) => {
  const [snapshot, setSnapshot] = useState<SessionGitSnapshot | null>(null);
  const [watchId, setWatchId] = useState<string | null>(null);
  const [visits, setVisits] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let id: string | null = null;
    let unsub: (() => void) | null = null;
    void (async () => {
      let result: { watchId: string; snapshot: SessionGitSnapshot } | null;
      try {
        result = await api.startSessionGitWatch(projectPath);
      } catch {
        // The view reports its own read errors; without a watch it just does not refresh by itself.
        return;
      }
      if (!result) return;
      if (cancelled) {
        void api.stopSessionGitWatch(result.watchId);
        return;
      }
      id = result.watchId;
      setWatchId(id);
      setSnapshot(result.snapshot);
      unsub = api.onSessionGitChanged(id, setSnapshot);
    })();
    return () => {
      cancelled = true;
      unsub?.();
      if (id) void api.stopSessionGitWatch(id);
      setWatchId(null);
    };
  }, [projectPath]);

  useGitWatchVisibility(watchId, isActive);

  // Counts cannot see a second edit to an already-changed file, so coming back to the tab re-reads too.
  const wasActive = useRef(isActive);
  useEffect(() => {
    if (isActive && !wasActive.current) setVisits((n) => n + 1);
    wasActive.current = isActive;
  }, [isActive]);

  return (
    <GitDiffView
      projectPath={projectPath}
      label={label}
      refreshToken={`${visits}|${countsToken(snapshot)}`}
    />
  );
};
