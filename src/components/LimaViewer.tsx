import React, { useCallback, useEffect, useState } from 'react';
import { HardDrive, Container, RefreshCw, AlertCircle, Play, Square, Loader2 } from 'lucide-react';
import { api, type LimaVm, type LimaDockerContainer, type LimaContainerStats, type LimaVmStats } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { HeaderLabel } from './HeaderLabel';
import { SURFACE_BODY_BG, SURFACE_HEADER, SURFACE_RING } from '@/lib/surfaceStyles';
import { fireAndLog } from "@/lib/fireAndLog";
import { useSurfaceVisible } from '@/hooks/useSurfaceVisible';
import { parseDockerPorts } from '@/lib/dockerPorts';
import { LimaContainerInside } from './LimaContainerInside';
import { LimaVmStatsPanel } from './LimaVmStats';
import { formatBytes } from '@/lib/formatBytes';
import { useLimaStats } from '@/hooks/useLimaStats';

// Each poll spawns `limactl` in the daemon: stop while hidden, and containers poll slowest.
const VM_POLL_INTERVAL_MS = 5000;
const CONTAINER_POLL_INTERVAL_MS = 15000;

function vmPillPalette(status: string, pending: 'starting' | 'stopping' | undefined): string {
  if (pending) return 'text-amber-300 bg-amber-500/20';
  const s = status.toLowerCase();
  if (s === 'running') return 'text-emerald-400 bg-emerald-500/10';
  if (s === 'stopped') return 'text-red-400 bg-red-500/15';
  if (s === 'broken' || s === 'error') return 'text-red-400 bg-red-500/15';
  return 'text-amber-300 bg-amber-500/15';
}

function containerPillPalette(state: string, pending: 'starting' | 'stopping' | undefined): string {
  if (pending) return 'text-amber-300 bg-amber-500/20';
  const s = state.toLowerCase();
  if (s === 'running') return 'text-emerald-400 bg-emerald-500/10';
  if (s === 'exited' || s === 'dead' || s === 'created') return 'text-muted-foreground bg-muted/40';
  if (s === 'paused') return 'text-amber-300 bg-amber-500/15';
  if (s === 'restarting') return 'text-blue-300 bg-blue-500/15';
  return 'text-muted-foreground bg-muted/40';
}

const CARD_SHELL = cn('rounded-md border-0 overflow-hidden', SURFACE_BODY_BG, SURFACE_RING);

const CARD_HEADER = cn('w-full flex items-center justify-between gap-3 px-3 py-2 transition-colors text-left', SURFACE_HEADER);

const VALUE_PILL =
  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono font-medium text-foreground bg-background shadow-[0_0_0_1px_color-mix(in_oklch,var(--color-muted-foreground)_45%,transparent)]';

function formatContainerStats(s: LimaContainerStats): string {
  const mem = s.memUsedBytes === null ? '—' : formatBytes(s.memUsedBytes);
  const cpu = s.cpuPercent === null ? '—' : `${s.cpuPercent.toFixed(s.cpuPercent >= 10 ? 0 : 1)}%`;
  const cache = !s.cacheBytes ? '' : ` · ${formatBytes(s.cacheBytes)} cache`;
  return `${mem}${cache} · CPU ${cpu}`;
}

function ContainerStatsRow({ stats }: { stats: LimaContainerStats | undefined }) {
  if (!stats) return null;
  return (
    <>
      <HeaderLabel>Mem</HeaderLabel>
      <span data-testid="container-stats" className="font-mono truncate min-w-0">{formatContainerStats(stats)}</span>
    </>
  );
}

interface LimaViewerProps {
  isActive: boolean;
}

const LOOPBACK = new Set(['127.0.0.1', '[::1]', 'localhost']);

const ContainerPorts: React.FC<{ raw: string }> = ({ raw }) => {
  const { published, exposed } = parseDockerPorts(raw);
  if (published.length === 0 && exposed.length === 0) {
    return <span className="font-mono min-w-0">—</span>;
  }
  return (
    <div className="min-w-0 flex flex-col gap-0.5 font-mono" title={raw}>
      {published.map((p) => (
        <div
          key={`${p.hostIp}|${p.hostPort}|${p.containerPort}|${p.protocol}`}
          data-testid="published-port"
          className="flex items-baseline gap-1.5 min-w-0"
        >
          <span className="tabular-nums">{p.hostPort}</span>
          <span className="text-muted-foreground" aria-label="maps to">→</span>
          <span className="tabular-nums text-muted-foreground">{p.containerPort}</span>
          {p.protocol !== 'tcp' && <span className="text-muted-foreground">{p.protocol}</span>}
          {p.hostIp === '0.0.0.0' ? (
            <span className="font-sans text-[10px] text-amber-500">all interfaces</span>
          ) : !LOOPBACK.has(p.hostIp) ? (
            <span className="text-muted-foreground truncate">{p.hostIp}</span>
          ) : null}
        </div>
      ))}
      {exposed.length > 0 && (
        <div data-testid="exposed-ports" className="text-muted-foreground">
          {exposed.map((e) => (e.protocol && e.protocol !== 'tcp' ? `${e.port}/${e.protocol}` : e.port)).join(', ')}
          <span className="font-sans"> not published</span>
        </div>
      )}
    </div>
  );
};

export const LimaViewer: React.FC<LimaViewerProps> = ({ isActive }) => {
  const visible = useSurfaceVisible(isActive);
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [vms, setVms] = useState<LimaVm[]>([]);
  const [selectedVm, setSelectedVm] = useState<string | null>(null);
  const [containers, setContainers] = useState<LimaDockerContainer[]>([]);
  const [containersLoading, setContainersLoading] = useState(false);
  const [containersError, setContainersError] = useState<string | null>(null);
  const [containerStats, setContainerStats] = useState<LimaContainerStats[]>([]);
  const vmStats = useLimaStats();
  const [refreshing, setRefreshing] = useState(false);
  const [pendingAction, setPendingAction] = useState<Record<string, 'starting' | 'stopping'>>({});
  const [pendingContainerAction, setPendingContainerAction] = useState<Record<string, 'starting' | 'stopping'>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [insideOpen, setInsideOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggleInside = useCallback((key: string) => {
    setInsideOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }, []);

  const loadVms = useCallback(async () => {
    const check = await api.limaCheckInstalled();
    setInstalled(check.installed);
    if (!check.installed) {
      setVms([]);
      return;
    }
    const next = await api.limaListVms();
    setVms(next);
    setSelectedVm((prev) => {
      if (prev && next.some((v) => v.name === prev)) return prev;
      const firstRunning = next.find((v) => v.status === 'Running');
      return firstRunning?.name ?? next[0]?.name ?? null;
    });
  }, []);

  const loadContainers = useCallback(async (vmName: string, vmStatus: string) => {
    if (vmStatus !== 'Running') {
      setContainers([]);
      setContainerStats([]);
      setContainersError(null);
      return;
    }
    api.limaContainerStats(vmName).then(setContainerStats).catch(() => { setContainerStats([]); });
    setContainersLoading(true);
    try {
      const next = await api.limaListContainers(vmName);
      setContainers(next);
      setContainersError(null);
    } catch (err) {
      setContainersError(err instanceof Error ? err.message : String(err));
    } finally {
      setContainersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void loadVms();
    const id = setInterval(() => {
      if (!cancelled) void loadVms();
    }, VM_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [loadVms, visible]);

  const selectedVmObj = vms.find((v) => v.name === selectedVm) ?? null;
  const vmStatsByName = new Map((vmStats?.vms ?? []).map((v) => [v.name, v]));
  const statsFor = (id: string): LimaContainerStats | undefined =>
    containerStats.find((s) => id.startsWith(s.id) || s.id.startsWith(id));
  const selectedVmStatus = selectedVmObj?.status ?? 'Stopped';
  useEffect(() => {
    if (!selectedVm) {
      setContainers([]);
      setContainerStats([]);
      return;
    }
    setContainerStats([]);
    if (!visible) return;
    void loadContainers(selectedVm, selectedVmStatus);
    const id = setInterval(() => {
      void loadContainers(selectedVm, selectedVmStatus);
    }, CONTAINER_POLL_INTERVAL_MS);
    return () => { clearInterval(id); };
  }, [selectedVm, selectedVmStatus, loadContainers, visible]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadVms();
      if (selectedVm) await loadContainers(selectedVm, selectedVmStatus);
    } finally {
      setRefreshing(false);
    }
  };

  const handleStart = async (vmName: string) => {
    setActionError(null);
    setPendingAction((prev) => ({ ...prev, [vmName]: 'starting' }));
    try {
      await api.limaStartVm(vmName);
      await loadVms();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setPendingAction((prev) => {
        const next = { ...prev };
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- intentional removal of one property from a copied object; rest-spread alternative is more allocation-heavy.
        delete next[vmName];
        return next;
      });
    }
  };

  const handleStop = async (vmName: string) => {
    setActionError(null);
    setPendingAction((prev) => ({ ...prev, [vmName]: 'stopping' }));
    try {
      await api.limaStopVm(vmName);
      await loadVms();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setPendingAction((prev) => {
         
        const next = { ...prev };
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- intentional removal of one property from a copied object; rest-spread alternative is more allocation-heavy.
        delete next[vmName];
        return next;
      });
    }
  };

  const handleStartContainer = async (vmName: string, containerId: string) => {
    setActionError(null);
    setPendingContainerAction((prev) => ({ ...prev, [containerId]: 'starting' }));
    try {
      await api.limaStartContainer(vmName, containerId);
      await loadContainers(vmName, 'Running');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
         
      setPendingContainerAction((prev) => {
        const next = { ...prev };
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- intentional removal of one property from a copied object; rest-spread alternative is more allocation-heavy.
        delete next[containerId];
        return next;
      });
    }
  };

  const handleStopContainer = async (vmName: string, containerId: string) => {
    setActionError(null);
    setPendingContainerAction((prev) => ({ ...prev, [containerId]: 'stopping' }));
    try {
      await api.limaStopContainer(vmName, containerId);
      await loadContainers(vmName, 'Running');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
         
    } finally {
      setPendingContainerAction((prev) => {
        const next = { ...prev };
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- intentional removal of one property from a copied object; rest-spread alternative is more allocation-heavy.
        delete next[containerId];
        return next;
      });
    }
  };

  if (installed === false) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <div className="max-w-md text-center space-y-3">
          <AlertCircle className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-semibold">Lima not found</h2>
          <p className="text-sm text-muted-foreground">
            <code className="font-mono px-1.5 py-0.5 rounded bg-muted">limactl</code> isn't on your PATH.
            Install it with <code className="font-mono px-1.5 py-0.5 rounded bg-muted">brew install lima</code>,
            then refresh.
          </p>
          <Button variant="outline" size="sm" onClick={fireAndLog('lima-viewer:click', handleRefresh)}>
            <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', refreshing && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Lima VMs</h2>
          <span className="text-xs text-muted-foreground">
            {vms.length} VM{vms.length === 1 ? '' : 's'}
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={fireAndLog('lima-viewer:refresh', handleRefresh)} disabled={refreshing}>
          <RefreshCw className={cn('w-3.5 h-3.5 mr-1.5', refreshing && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {actionError && (
        <div className="px-4 py-2 border-b border-border/50 bg-red-500/10 text-red-400 text-xs font-mono flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 truncate">{actionError}</span>
          <button
            onClick={() => { setActionError(null); }}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <div className="w-[340px] shrink-0 border-r border-border/50 overflow-y-auto">
          {vms.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground">
              No Lima VMs configured. Create one with{' '}
              <code className="font-mono px-1 rounded bg-muted">limactl create</code>.
            </div>
          ) : (
            <div className="p-2 space-y-1.5">
              {vms.map((vm) => {
                const isSelected = selectedVm === vm.name;
                const action = pendingAction[vm.name];
                const isRunning = vm.status === 'Running';
                const isStopped = vm.status === 'Stopped';
                const pillLabel = action === 'starting'
                  ? 'Starting…'
                  : action === 'stopping'
                    ? 'Stopping…'
                    : vm.status;
                const showDot = !!action || vm.status.toLowerCase() === 'broken';
                return (
                  <div key={vm.name} data-testid="lima-vm-card" className={cn(CARD_SHELL, isSelected && 'ring-1 ring-accent')}>
                    <button
                      type="button"
                      onClick={() => { setSelectedVm(vm.name); }}
                      className={cn(CARD_HEADER, 'hover:bg-accent/40', isSelected && 'bg-accent/60')}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide',
                            vmPillPalette(vm.status, action),
                          )}
                        >
                          {showDot && (
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                          )}
                          {pillLabel}
                        </span>
                        <span className="truncate text-sm font-medium">{vm.name}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0">→</span>
                    </button>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3 pb-2.5 pt-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <HeaderLabel className="inline-block w-10 shrink-0">Arch</HeaderLabel>
                        <span className={VALUE_PILL}>{vm.arch}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <HeaderLabel className="inline-block w-10 shrink-0">CPU</HeaderLabel>
                        <span className={VALUE_PILL}>{vm.cpus}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <HeaderLabel className="inline-block w-10 shrink-0">Mem</HeaderLabel>
                        <span className={VALUE_PILL}>{formatBytes(vm.memoryBytes)}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <HeaderLabel className="inline-block w-10 shrink-0">Disk</HeaderLabel>
                        <span className={VALUE_PILL}>{formatBytes(vm.diskBytes)}</span>
                      </div>

                      {isRunning && vmStats && vmStatsByName.has(vm.name) && (
                        <LimaVmStatsPanel
                          allocatedBytes={vm.memoryBytes}
                          hostMemoryBytes={vmStats.hostMemoryBytes}
                          stats={vmStatsByName.get(vm.name) as LimaVmStats}
                          issues={vmStats.issues.filter((i) => i.vm === vm.name)}
                        />
                      )}

                      <div className="col-span-2 pt-1">
                        <div className="inline-flex items-center rounded border border-border bg-background overflow-hidden">
                          {action ? (
                            <span className="h-7 w-14 inline-flex items-center justify-center text-muted-foreground">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            </span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={!isStopped}
                                onClick={(e) => { e.stopPropagation(); void handleStart(vm.name); }}
                                className="h-7 w-7 inline-flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                title={isStopped ? `Start ${vm.name}` : `Already ${vm.status.toLowerCase()}`}
                              >
                                <Play className="h-3.5 w-3.5" />
                              </button>
                              <span className="h-5 w-px bg-border" aria-hidden />
                              <button
                                type="button"
                                disabled={!isRunning}
                                onClick={(e) => { e.stopPropagation(); void handleStop(vm.name); }}
                                className="h-7 w-7 inline-flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                title={isRunning ? `Stop ${vm.name}` : `Already ${vm.status.toLowerCase()}`}
                              >
                                <Square className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {!selectedVmObj ? (
            <div className="p-8 text-sm text-muted-foreground">
              Select a VM to see its Docker containers.
            </div>
          ) : selectedVmObj.status !== 'Running' ? (
            <div className="p-8 max-w-md">
              <div className="text-sm font-semibold mb-1">{selectedVmObj.name}</div>
              <p className="text-sm text-muted-foreground">
                VM status is <span className="font-mono">{selectedVmObj.status}</span>. Start it to see
                containers.
              </p>
            </div>
          ) : (
            <div className="flex flex-col h-full">
              <div className="px-4 py-2 border-b border-border/50 flex items-center gap-2">
                <Container className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold">Docker containers in {selectedVmObj.name}</span>
                <span className="text-[10px] text-muted-foreground ml-auto">
                  {containersLoading
                    ? 'loading…'
                    : `${containers.length} container${containers.length === 1 ? '' : 's'}`}
                </span>
              </div>
              {containersError ? (
                <div className="p-4 text-sm text-red-400 font-mono">{containersError}</div>
              ) : containers.length === 0 && !containersLoading ? (
                <div className="p-8 text-sm text-muted-foreground">
                  No containers running in this VM.
                </div>
              ) : (
                <ul className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 items-start gap-2 p-3">
                  {containers.map((c) => {
                    const cAction = pendingContainerAction[c.id];
                    const cState = c.state.toLowerCase();
                    const cIsRunning = cState === 'running';
                    const cIsStopped = ['exited', 'created', 'dead'].includes(cState);
                    const cPillLabel = cAction === 'starting'
                      ? 'Starting…'
                      : cAction === 'stopping'
                        ? 'Stopping…'
                        : c.state;
                    const cShowDot = !!cAction || cState === 'restarting' || cState === 'paused';
                    return (
                      <li key={c.id} className={CARD_SHELL}>
                        <header className={cn(CARD_HEADER, 'py-1.5')}>
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={cn(
                                'shrink-0 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide',
                                containerPillPalette(c.state, cAction),
                              )}
                            >
                              {cShowDot && (
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                              )}
                              {cPillLabel}
                            </span>
                            <span className="break-all text-xs font-medium font-mono">
                              {c.name}
                            </span>
                          </div>
                          <div className="shrink-0 inline-flex items-center rounded border border-border bg-background overflow-hidden">
                            {cAction ? (
                              <span className="h-6 w-12 inline-flex items-center justify-center text-muted-foreground">
                                <Loader2 className="h-3 w-3 animate-spin" />
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={!cIsStopped}
                                  onClick={() => void handleStartContainer(selectedVmObj.name, c.id)}
                                  className="h-6 w-6 inline-flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                  title={cIsStopped ? `Start ${c.name}` : `Already ${c.state}`}
                                >
                                  <Play className="h-3 w-3" />
                                </button>
                                <span className="h-4 w-px bg-border" aria-hidden />
                                <button
                                  type="button"
                                  disabled={!cIsRunning}
                                  onClick={() => void handleStopContainer(selectedVmObj.name, c.id)}
                                  className="h-6 w-6 inline-flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                                  title={cIsRunning ? `Stop ${c.name}` : `Already ${c.state}`}
                                >
                                  <Square className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </header>

                        <div className="px-3 py-1.5 grid grid-cols-[3rem_1fr] gap-x-2 gap-y-0.5 items-baseline text-[11px]">
                          <HeaderLabel>Image</HeaderLabel>
                          <span className="font-mono break-all min-w-0">{c.image}</span>
                          <HeaderLabel>Status</HeaderLabel>
                          <span className="font-mono truncate min-w-0" title={c.status}>{c.status || '—'}</span>
                          <HeaderLabel>Ports</HeaderLabel>
                          <ContainerPorts raw={c.ports} />
                          {cIsRunning && <ContainerStatsRow stats={statsFor(c.id)} />}
                        </div>
                        <LimaContainerInside
                          vmName={selectedVmObj.name}
                          containerId={c.id}
                          state={c.state}
                          open={insideOpen.has(`${selectedVmObj.name}/${c.id}`)}
                          onToggle={() => toggleInside(`${selectedVmObj.name}/${c.id}`)}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
