import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FolderOpen, Plus, ArrowUp, ArrowDown, ArrowUpDown, Zap, List, Pin, Settings, EyeOff, Eye, Trash2, AlertTriangle, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TooltipProvider, TooltipSimple } from "@/components/ui/tooltip-modern";
import type { Project } from "@/lib/api";
import { cn } from "@/lib/utils";
import { AccountBadge } from "@/components/AccountBadge";
import { AccountPicker } from "@/components/AccountPicker";
import { fireAndLog } from "@/lib/fireAndLog";
import { formatRelativeTime } from "@/lib/relativeTime";
import { CloudSessionsPanel } from "@/components/cloud-sessions/CloudSessionsPanel";
import type { CloudPickup } from "@/lib/cloudSessions";
import { ProjectsViewToggle, type ProjectsView } from "@/components/cloud-sessions/ProjectsViewToggle";
import { useCloudSessions } from "@/hooks/useCloudSessions";

type SortKey = 'name' | 'account' | 'lastActivity';
type SortDir = 'asc' | 'desc';

interface ProjectListProps {
  projects: Project[];
  onProjectClick: (project: Project) => void;
  onOpenProject?: () => void | Promise<void>;
  onNewProject?: () => void | Promise<void>;
  onQuickLaunch?: (project: Project) => void | Promise<void>;
  onTogglePin?: (project: Project, pinned: boolean) => void | Promise<void>;
  onOpenSettings?: (project: Project) => void | Promise<void>;
  onHide?: (project: Project) => void | Promise<void>;
  onDelete?: (project: Project) => void | Promise<void>;
  hiddenProjects?: Project[];
  onUnhide?: (project: Project) => void | Promise<void>;
  isProjectOpen?: (project: Project) => boolean;
  isFolderOpen?: (path: string) => boolean;
  /** Without it there is no Cloud sessions view. */
  onCloudSessionOpen?: (picked: CloudPickup) => void;
  loading?: boolean;
  className?: string;
}

const getProjectName = (path: string): string => {
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] || path;
};

const getDisplayPath = (path: string): string => {
  const homeIndicators = ['/Users/', '/home/'];
  for (const indicator of homeIndicators) {
    if (path.includes(indicator)) {
      const parts = path.split('/');
      const userIndex = parts.findIndex((_part, i) =>
        i > 0 && parts[i - 1] === indicator.split('/')[1]
      );
      if (userIndex > 0) {
        return `~/${parts.slice(userIndex + 1).join('/')}`;
      }
    }
  }
  return path;
};

export const ProjectList: React.FC<ProjectListProps> = ({
  projects,
  onProjectClick,
  onOpenProject,
  onNewProject,
  onQuickLaunch,
  onTogglePin,
  onOpenSettings,
  onHide,
  onDelete,
  hiddenProjects = [],
  onUnhide,
  isProjectOpen,
  isFolderOpen,
  onCloudSessionOpen,
  loading = false,
  className,
}) => {
  const [pendingHide, setPendingHide] = useState<Project | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [view, setView] = useState<ProjectsView>('projects');
  const cloud = useCloudSessions(view === 'cloud');
  const viewToggle = onCloudSessionOpen && (
    <ProjectsViewToggle view={view} onChange={setView} waiting={cloud.waiting} />
  );
  const pendingDeleteName = pendingDelete ? getProjectName(pendingDelete.path) : '';
  const pendingDeleteOpen = pendingDelete !== null && (isProjectOpen?.(pendingDelete) ?? false);
  const closeDelete = () => {
    setPendingDelete(null);
  };
  const [sortKey, setSortKey] = useState<SortKey>('lastActivity');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [accountFilter, setAccountFilter] = useState<string>('all');

  const accountOptions = useMemo(() => {
    const names = new Set<string>();
    for (const p of projects) {
      names.add(p.account_name ?? '(unassigned)');
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const visibleProjects = useMemo(() => {
    const filtered = accountFilter === 'all'
      ? projects
      : projects.filter((p) => (p.account_name ?? '(unassigned)') === accountFilter);

    const dir = sortDir === 'asc' ? 1 : -1;
    const bySortKey = (a: Project, b: Project): number => {
      switch (sortKey) {
        case 'name':
          return getProjectName(a.path).localeCompare(getProjectName(b.path)) * dir;
        case 'account':
          return (a.account_name ?? '').localeCompare(b.account_name ?? '') * dir;
        case 'lastActivity': {
          // Session mtime only: working-tree edits and `git pull` are not Claude activity.
          const av = a.most_recent_session ?? 0;
          const bv = b.most_recent_session ?? 0;
          return (av - bv) * dir;
        }
      }
    };

    // Pinned-first is deliberately NOT multiplied by `dir`, or ascending sorts sink pinned rows.
    const cmp = (a: Project, b: Project): number => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return bySortKey(a, b);
    };
    return [...filtered].sort(cmp);
  }, [projects, accountFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'lastActivity' ? 'desc' : 'asc');
    }
  };

  const SortIcon: React.FC<{ k: SortKey }> = ({ k }) => {
    if (sortKey !== k) {
      return <ArrowUpDown className="inline h-3 w-3 ml-1 opacity-30" />;
    }
    return sortDir === 'asc'
      ? <ArrowUp className="inline h-3 w-3 ml-1 opacity-80" />
      : <ArrowDown className="inline h-3 w-3 ml-1 opacity-80" />;
  };

  return (
    <TooltipProvider>
    <div className={cn("h-full overflow-hidden", className)}>
      <div className="max-w-6xl mx-auto flex flex-col h-full">
        <div className="p-6 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Projects</h1>
              <p className="mt-1 text-body-small text-muted-foreground">
                Select a project to start working with Claude Code
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onUnhide && hiddenProjects.length > 0 && (
                <Button
                  onClick={() => { setShowHidden(true); }}
                  variant="ghost"
                  size="default"
                  className="flex items-center gap-2 text-muted-foreground"
                  aria-label={`Hidden projects (${hiddenProjects.length})`}
                >
                  <EyeOff className="h-4 w-4" />
                  Hidden projects ({hiddenProjects.length})
                </Button>
              )}
              {onNewProject && (
                <motion.div
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                >
                  <Button
                    onClick={fireAndLog('project-list:new-project', onNewProject)}
                    variant="outline"
                    size="default"
                    className="flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" />
                    New Project
                  </Button>
                </motion.div>
              )}
              <motion.div
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.15 }}
              >
                <Button
                  onClick={fireAndLog('project-list:click', onOpenProject)}
                  size="default"
                  className="flex items-center gap-2"
                >
                  <FolderOpen className="h-4 w-4" />
                  Open Project
                </Button>
              </motion.div>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 px-6 pb-6 flex flex-col">
          {onCloudSessionOpen && view === 'cloud' ? (
            <Card className="p-6 flex-1 min-h-0 flex flex-col">
              <CloudSessionsPanel
                cloud={cloud}
                viewToggle={viewToggle}
                isFolderOpen={isFolderOpen}
                onOpen={onCloudSessionOpen}
              />
            </Card>
          ) : loading && projects.length === 0 ? (
            <Card className="p-6 flex-1 min-h-0 flex flex-col" data-testid="project-list-skeleton" aria-busy="true">
              <div className="h-6 w-48 mb-4 rounded bg-muted animate-pulse" />
              <div className="flex flex-col gap-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-4 w-6 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-16 rounded bg-muted animate-pulse" />
                    <div className="h-8 flex-1 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-20 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-24 rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            </Card>
          ) : projects.length > 0 ? (
            <Card className="p-6 flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between mb-4 gap-3 shrink-0">
                {viewToggle ?? (
                  <h2 className="text-heading-4">
                    Recent Projects
                    <span className="ml-2 text-caption text-muted-foreground font-normal">
                      ({visibleProjects.length}{accountFilter !== 'all' ? ` of ${projects.length}` : ''})
                    </span>
                  </h2>
                )}
                {accountOptions.length > 1 && (
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Account
                    </label>
                    <AccountPicker
                      accounts={accountOptions}
                      value={accountFilter}
                      onChange={setAccountFilter}
                      allowAll
                    />
                  </div>
                )}
              </div>
          
          <div className="-mx-2 flex-1 min-h-0 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card z-10">
                <tr className="text-left text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border/50">
                  <th className="w-[124px] px-3 py-2 font-medium">Launchers</th>
                  <th
                    className="w-full px-3 py-2 font-medium cursor-pointer hover:text-foreground select-none"
                    onClick={() => { toggleSort('name'); }}
                  >
                    Name<SortIcon k="name" />
                  </th>
                  <th
                    className="px-3 py-2 font-medium cursor-pointer hover:text-foreground select-none"
                    onClick={() => { toggleSort('account'); }}
                  >
                    Account<SortIcon k="account" />
                  </th>
                  <th
                    className="px-3 py-2 font-medium text-right cursor-pointer hover:text-foreground select-none"
                    onClick={() => { toggleSort('lastActivity'); }}
                    title="When Claude last had a session for this project."
                  >
                    Last activity<SortIcon k="lastActivity" />
                  </th>
                  <th className="w-[172px] px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleProjects.map((project, index) => {
                  const lastActivity = project.most_recent_session ?? 0;
                  const isPinBoundary =
                    !!project.pinned && !!visibleProjects[index + 1] && !visibleProjects[index + 1].pinned;
                  return (
                    <motion.tr
                      data-pin-boundary={isPinBoundary ? 'true' : undefined}
                      key={project.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15, delay: index * 0.02 }}
                      className={cn(
                        "transition-colors hover:bg-accent/40",
                        "border-b border-border/30",
                        // 5px double = 1px/3px/1px lines. Not a box-shadow: rows in a collapsed table never paint one.
                        // `!` because the unlayered `* { border-color }` in styles.css overrides border-color utilities.
                        isPinBoundary &&
                          "border-b-[5px] [border-bottom-style:double] [border-bottom-color:color-mix(in_oklch,var(--color-muted-foreground)_45%,transparent)]!",
                      )}
                    >
                      <td className="px-3 py-2 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          <TooltipSimple content="View this project's sessions">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onProjectClick(project);
                              }}
                              className="h-auto min-w-[3.25rem] flex-col gap-0 px-2 py-1 tabular-nums"
                              aria-label={`Sessions (${project.sessions.length})`}
                            >
                              <span className="flex items-center gap-1">
                                <List className="h-3.5 w-3.5" />
                                {project.sessions.length}
                              </span>
                              <span data-launcher-caption className="text-[9px] font-normal leading-none text-muted-foreground">Sessions</span>
                            </Button>
                          </TooltipSimple>
                          {onQuickLaunch && (
                            <TooltipSimple content="Quick launch a new session (skips the sessions page)">
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onQuickLaunch(project);
                                }}
                                className="h-auto min-w-[2.25rem] flex-col gap-0.5 px-2 py-1"
                                aria-label="Launch"
                              >
                                <Zap className="h-3.5 w-3.5" />
                                <span data-launcher-caption className="text-[9px] font-normal leading-none text-muted-foreground">New</span>
                              </Button>
                            </TooltipSimple>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-medium">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              data-project-name
                              onClick={() => { onProjectClick(project); }}
                              className="block max-w-full truncate text-left text-foreground hover:underline focus-visible:underline focus:outline-none"
                              title="View this project's sessions"
                            >
                              {getProjectName(project.path)}
                            </button>
                            {/* break-all, not break-words: paths have no spaces to break at. */}
                            <div
                              data-project-path
                              className="break-all font-mono text-[11px] font-normal leading-tight text-muted-foreground/70"
                              title={project.path}
                            >
                              {getDisplayPath(project.path)}
                            </div>
                            {project.sessions.length === 0 && (
                              <TooltipSimple content="Claude Code has a folder for this project but no session transcripts in it.">
                                <span
                                  data-no-history
                                  className="mt-1 mr-1 inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                                >
                                  <History className="h-3 w-3" />
                                  No Claude history
                                </span>
                              </TooltipSimple>
                            )}
                            {!project.path_exists && (
                              <TooltipSimple content="This folder no longer exists on disk. Its Claude history is still here.">
                                <span
                                  data-folder-missing
                                  className="mt-1 inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  Folder missing
                                </span>
                              </TooltipSimple>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {project.account_name && (
                          <AccountBadge name={project.account_name} />
                        )}
                      </td>
                      <td
                        className="px-3 py-2 text-right text-muted-foreground text-xs tabular-nums whitespace-nowrap"
                        title={
                          lastActivity
                            ? new Date(lastActivity * 1000).toLocaleString()
                            : ''
                        }
                      >
                        {lastActivity ? formatRelativeTime(lastActivity) : '—'}
                      </td>
                      <td className="px-3 py-2 align-top">
                        <div className="flex items-center gap-1.5">
                          {onOpenSettings && (
                            <TooltipSimple content="Project settings — CLAUDE.md and hooks">
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onOpenSettings(project);
                                }}
                                className="h-8 w-8 text-muted-foreground"
                                aria-label="Project settings"
                              >
                                <Settings className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipSimple>
                          )}
                          {onHide && (
                            <TooltipSimple content="Hide from this list — nothing is deleted">
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingHide(project);
                                }}
                                className="h-8 w-8 text-muted-foreground"
                                aria-label="Hide project"
                              >
                                <EyeOff className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipSimple>
                          )}
                          {onDelete && (
                            <TooltipSimple content="Delete the folder and its Claude history">
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPendingDelete(project);
                                }}
                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                aria-label="Delete project"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </TooltipSimple>
                          )}
                          {onTogglePin && (
                            <TooltipSimple content={project.pinned ? "Unpin this project" : "Pin this project to the top"}>
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void onTogglePin(project, !project.pinned);
                                }}
                                className={cn(
                                  "h-8 w-8",
                                  project.pinned
                                    ? "text-foreground"
                                    : "text-muted-foreground/60",
                                )}
                                aria-label={project.pinned ? "Unpin this project" : "Pin this project"}
                              >
                                <Pin className={cn("h-3.5 w-3.5", project.pinned && "fill-current")} />
                              </Button>
                            </TooltipSimple>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
            </Card>
          ) : (
            <Card className="p-12">
              {viewToggle && <div className="mb-8">{viewToggle}</div>}
              <div className="flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <FolderOpen className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-heading-3 mb-2">No recent projects</h3>
                <p className="text-body-small text-muted-foreground mb-6">
                  Open a project to get started with Claude Code
                </p>
                <motion.div
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                >
                  <Button
                    onClick={fireAndLog('project-list:click', onOpenProject)}
                    size="default"
                    className="flex items-center gap-2"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Open Your First Project
                  </Button>
                </motion.div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
    <Dialog
      open={pendingHide !== null}
      onOpenChange={(open) => { if (!open) setPendingHide(null); }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <EyeOff className="h-4 w-4 text-muted-foreground" />
            Hide {pendingHide ? getProjectName(pendingHide.path) : 'project'}?
          </DialogTitle>
          <DialogDescription>
            This is non-destructive. The project leaves this list, and
            nothing is deleted: the folder and its Claude Code history stay
            exactly as they are. A pinned project is unpinned.
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          To bring it back, use <span className="font-medium text-foreground">Hidden projects</span> at
          the top of the Projects page, or open or add the folder again.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setPendingHide(null); }}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const project = pendingHide;
              setPendingHide(null);
              if (project && onHide) void onHide(project);
            }}
          >
            Hide project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog
      open={pendingDelete !== null}
      onOpenChange={(open) => { if (!open) closeDelete(); }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete {pendingDeleteName || 'project'}?
          </DialogTitle>
          <DialogDescription className="font-medium text-destructive">
            This is destructive and cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              {pendingDelete?.path_exists === false ? (
                <>The project folder is already gone from disk, so there is nothing to move.</>
              ) : (
                <>
                  The project folder{' '}
                  <span className="break-all font-mono text-xs">{pendingDelete?.path}</span>{' '}
                  and everything in it moves to the macOS Trash. Once the Trash is
                  emptied, it is gone.
                </>
              )}
            </li>
            <li>
              All Claude Code history for this project is <span className="font-semibold">permanently deleted</span>,
              on every account: sessions and transcripts, file edit history, tasks,
              project memory, its saved settings and trust, and the prompts typed
              there. The Trash does not keep any of it.
            </li>
            <li>It leaves the Projects list.</li>
          </ul>
          <p className="text-muted-foreground">
            Only want it off the list? Cancel and use Hide instead — that deletes nothing.
          </p>
          {pendingDeleteOpen && (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-300">
              {pendingDeleteName} has an open session. Close its session tabs first, then delete it.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={closeDelete}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={pendingDeleteOpen}
            onClick={() => {
              const project = pendingDelete;
              closeDelete();
              if (project && onDelete) void onDelete(project);
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete forever
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={showHidden} onOpenChange={setShowHidden}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hidden projects</DialogTitle>
          <DialogDescription>
            Hidden projects keep their folders and Claude Code history. Unhide one
            to put it back on the Projects list.
          </DialogDescription>
        </DialogHeader>
        {hiddenProjects.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing is hidden.</p>
        ) : (
          <ul className="max-h-[50vh] divide-y divide-border/40 overflow-y-auto">
            {hiddenProjects.map((project) => (
              <li key={project.path} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{getProjectName(project.path)}</div>
                  <div className="break-all font-mono text-[11px] text-muted-foreground/70">
                    {getDisplayPath(project.path)}
                  </div>
                  {!project.path_exists && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3 w-3" />
                      Folder missing
                    </span>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5"
                  aria-label={`Unhide ${getProjectName(project.path)}`}
                  onClick={() => { if (onUnhide) void onUnhide(project); }}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Unhide
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
    </TooltipProvider>
  );
};
