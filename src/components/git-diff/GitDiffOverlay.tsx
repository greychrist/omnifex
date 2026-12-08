import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, GitCompare, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { api, type GitChangedFile } from "@/lib/api";
import { parseUnifiedDiff, type DiffFile } from "@/lib/unifiedDiff";
import { languageForPath } from "@/lib/diffLanguage";
import { useSplitWidth } from "@/hooks/useSplitWidth";
import { SplitHandle } from "@/components/ui/SplitHandle";
import { DiffFileTree } from "./DiffFileTree";
import { SplitDiffView } from "./SplitDiffView";

// Never polls: the caller bumps `refreshToken` from the git watcher.
// Context expansion is whole-file, not per-gap: git cannot widen one hunk in isolation.

const CONTEXT_LADDER = [3, 25, 100, 1_000_000] as const;

const PARSE_LINE_BUDGET = 60_000;

export interface GitDiffOverlayProps {
  projectPath: string;
  label?: string;
  onClose: () => void;
  refreshToken?: string;
  className?: string;
}

type Load<T> =
  | { state: "loading" }
  | { state: "ready"; value: T }
  | { state: "error"; message: string };

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export const GitDiffOverlay: React.FC<GitDiffOverlayProps> = ({
  projectPath,
  label,
  onClose,
  refreshToken = '',
  className,
}) => {
  const [files, setFiles] = useState<Load<GitChangedFile[]>>({ state: "loading" });
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [patch, setPatch] = useState<Load<string>>({ state: "loading" });
  const [contextIndex, setContextIndex] = useState(0);
  const [listed, setListed] = useState<GitChangedFile[]>([]);
  const [defaultBase, setDefaultBase] = useState<string | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [base, setBase] = useState<string | null>(null);

  const baseSettled = useRef(false);

  const bodyRef = useRef<HTMLDivElement>(null);
  const treeSplit = useSplitWidth({
    storageKey: "omnifex.gitDiff.treeWidth",
    defaultWidth: 280,
    min: 180,
    minRight: 480,
    containerRef: bodyRef,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); };
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    baseSettled.current = false;
    setBase(null);
    setDefaultBase(null);
    setBranches([]);
    api.getGitDefaultBase(projectPath)
      .then((value) => { if (!cancelled) setDefaultBase(value); })
      .catch(() => undefined);
    api.listGitBranches(projectPath)
      .then((value) => { if (!cancelled) setBranches(value); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [projectPath]);

  useEffect(() => {
    let cancelled = false;
    setFiles({ state: "loading" });
    (base === null ? api.listGitChangedFiles(projectPath) : api.listGitChangedFiles(projectPath, base))
      .then((value) => {
        if (cancelled) return;
        setFiles({ state: "ready", value });
        setListed(value);
        // Keep the selection across a refresh: one fires on every save.
        setSelectedPath((current) => {
          if (current && value.some((f) => f.path === current)) return current;
          return value.length > 0 ? value[0].path : null;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFiles({ state: "error", message: errorMessage(err) });
      });
    return () => { cancelled = true; };
  }, [projectPath, base, refreshToken]);

  useEffect(() => {
    if (baseSettled.current || base !== null || files.state !== "ready") return;
    if (files.value.length > 0) { baseSettled.current = true; return; }
    if (defaultBase === null) return;
    baseSettled.current = true;
    setBase(defaultBase);
  }, [files, defaultBase, base]);

  const selectedOrigPath = useMemo(
    () => listed.find((f) => f.path === selectedPath)?.origPath,
    [listed, selectedPath],
  );

  useEffect(() => {
    if (!selectedPath) { setPatch({ state: "ready", value: "" }); return; }
    let cancelled = false;
    setPatch({ state: "loading" });
    api.getGitFileDiff(projectPath, selectedPath, CONTEXT_LADDER[contextIndex], {
      ...(base === null ? {} : { base }),
      ...(selectedOrigPath === undefined ? {} : { origPath: selectedOrigPath }),
    })
      .then((value) => { if (!cancelled) setPatch({ state: "ready", value }); })
      .catch((err: unknown) => {
        if (!cancelled) setPatch({ state: "error", message: errorMessage(err) });
      });
    return () => { cancelled = true; };
  }, [projectPath, selectedPath, selectedOrigPath, base, contextIndex, refreshToken]);

  // A new file starts at the narrowest context, or a small file after a large expanded one renders whole.
  const previousPath = useRef(selectedPath);
  useEffect(() => {
    if (previousPath.current !== selectedPath) {
      previousPath.current = selectedPath;
      setContextIndex(0);
    }
  }, [selectedPath]);

  const onSelect = useCallback((path: string) => {
    setSelectedPath(path);
    setContextIndex(0);
  }, []);

  const parsed: DiffFile | null = useMemo(() => {
    if (patch.state !== "ready" || patch.value === "") return null;
    const result = parseUnifiedDiff(patch.value, { maxLines: PARSE_LINE_BUDGET });
    return result?.files[0] ?? null;
  }, [patch]);

  const canExpandContext = contextIndex < CONTEXT_LADDER.length - 1;
  const onExpandContext = useCallback(() => {
    setContextIndex((i) => Math.min(i + 1, CONTEXT_LADDER.length - 1));
  }, []);

  const fileList = files.state === "ready" ? files.value : [];

  const baseOptions = useMemo(
    () => (defaultBase === null ? [] : [defaultBase, ...branches.filter((b) => b !== defaultBase)]),
    [defaultBase, branches],
  );

  return (
    <div
      className={cn(
        "absolute inset-0 z-30 flex flex-col bg-background",
        className,
      )}
    >
      <div className="flex flex-none items-center gap-2 border-b px-3 py-2">
        <GitCompare className="h-4 w-4 flex-none text-muted-foreground" />
        <span className="text-[13px] font-medium">
          {base === null ? "Working tree changes" : "Branch changes"}
        </span>
        {label && (
          <span className="font-mono text-[11px] text-foreground/80" title={projectPath}>
            {label}
          </span>
        )}
        {baseOptions.length > 0 && (
          <select
            aria-label="Compare against"
            value={base ?? ""}
            onChange={(e) => {
              baseSettled.current = true;
              setBase(e.target.value === "" ? null : e.target.value);
            }}
            className="h-6 rounded border border-border bg-background px-1.5 text-[11px]"
          >
            <option value="">Uncommitted</option>
            {baseOptions.map((b) => (
              <option key={b} value={b}>Branch vs {b}</option>
            ))}
          </select>
        )}
        {files.state === "ready" && (
          <span className="text-[11px] text-muted-foreground">
            {fileList.length} {fileList.length === 1 ? "file" : "files"}
          </span>
        )}
        <button
          type="button"
          aria-label="Close diff viewer"
          onClick={onClose}
          className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div ref={bodyRef} className="flex min-h-0 flex-1">
        <div
          data-testid="diff-file-pane"
          className="flex-none"
          style={{ width: treeSplit.width }}
        >
          {files.state === "error" ? (
            <p className="px-3 py-3 text-[12px] text-red-400">
              Could not read the working tree: {files.message}
            </p>
          ) : (
            <DiffFileTree
              files={fileList}
              selectedPath={selectedPath}
              onSelect={onSelect}
            />
          )}
        </div>

        <SplitHandle
          label="Resize the file list"
          onMouseDown={treeSplit.startResize}
          onDoubleClick={treeSplit.reset}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {selectedPath && (
            <div className="flex flex-none items-center gap-3 border-b px-3 py-1.5">
              <span
                data-testid="diff-header-path"
                className="truncate font-mono text-[12px]"
              >
                {selectedPath}
              </span>
              {parsed && (
                <span className="ml-auto flex flex-none items-center gap-2 font-mono text-[11px]">
                  <span className="text-emerald-400">+{parsed.added}</span>
                  <span className="text-red-400">−{parsed.removed}</span>
                </span>
              )}
            </div>
          )}

          <div className="min-h-0 flex-1">
            {patch.state === "loading" ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : patch.state === "error" ? (
              <p className="px-3 py-3 text-[12px] text-red-400">
                Could not read the diff: {patch.message}
              </p>
            ) : parsed ? (
              <SplitDiffView
                file={parsed}
                language={languageForPath(selectedPath ?? "")}
                canExpandContext={canExpandContext}
                onExpandContext={onExpandContext}
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <p className="text-[12px] text-muted-foreground">
                  {selectedPath ? "No diff to show for this file." : "Select a file."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
