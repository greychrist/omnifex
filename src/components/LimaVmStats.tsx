import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { LimaIssue, LimaVmStats } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatBytes } from '@/lib/formatBytes';
import { HeaderLabel } from './HeaderLabel';

interface Segment {
  bytes: number;
  className: string;
}

function Bar({ total, segments }: { total: number; segments: Segment[] }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden flex">
      {segments.map((s, i) => (
        <div
          key={i}
          className={cn('h-full', s.className)}
          style={{ width: `${total > 0 ? Math.min(100, (s.bytes / total) * 100) : 0}%` }}
        />
      ))}
    </div>
  );
}

function severityFill(issues: LimaIssue[], kind: LimaIssue['kind'], ok: string): string {
  const mine = issues.filter((i) => i.kind === kind);
  if (mine.some((i) => i.severity === 'critical')) return 'bg-red-500';
  if (mine.length > 0) return 'bg-amber-500';
  return ok;
}

const pct = (n: number): string => `${Math.round(n)}%`;

interface LimaVmStatsPanelProps {
  allocatedBytes: number;
  hostMemoryBytes: number;
  stats: LimaVmStats;
  issues: LimaIssue[];
}

export const LimaVmStatsPanel: React.FC<LimaVmStatsPanelProps> = ({ allocatedBytes, hostMemoryBytes, stats, issues }) => {
  const footprint = stats.hostFootprintBytes;
  const guest = stats.guest;
  return (
    <div data-testid="lima-vm-stats" className="col-span-2 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 items-center pt-1">
      <span className="whitespace-nowrap" title="Memory this VM holds on the Mac (Activity Monitor's Memory column)"><HeaderLabel>On Mac</HeaderLabel></span>
      <div className="min-w-0 space-y-0.5">
        <Bar total={allocatedBytes} segments={footprint === null ? [] : [{ bytes: footprint, className: severityFill(issues, 'host-memory', 'bg-violet-400') }]} />
        <div className="font-mono text-[10px] text-muted-foreground truncate">
          {footprint === null
            ? 'unavailable'
            : `${formatBytes(footprint)} of ${formatBytes(allocatedBytes)} · ${pct((footprint / hostMemoryBytes) * 100)} of Mac`}
        </div>
      </div>

      <span className="whitespace-nowrap" title="Memory inside the VM: what its programs use, and file cache the Mac still backs"><HeaderLabel>In VM</HeaderLabel></span>
      <div className="min-w-0 space-y-0.5">
        <Bar
          total={guest?.totalBytes ?? allocatedBytes}
          segments={guest ? [
            { bytes: guest.usedBytes, className: severityFill(issues, 'guest-memory', 'bg-sky-400') },
            { bytes: guest.cacheBytes, className: 'bg-sky-400/30' },
          ] : []}
        />
        <div className="font-mono text-[10px] text-muted-foreground truncate">
          {guest ? `${formatBytes(guest.usedBytes)} used · ${formatBytes(guest.cacheBytes)} cache` : 'unreachable'}
        </div>
      </div>

      <span className="whitespace-nowrap" title="Share of one Mac core; 100% is one full core"><HeaderLabel>CPU</HeaderLabel></span>
      <div className={cn('font-mono text-[10px]', issues.some((i) => i.kind === 'cpu') ? 'text-amber-400' : 'text-muted-foreground')}>
        {stats.cpuPercent === null ? '—' : pct(stats.cpuPercent)}
        {stats.cpuAvgPercent !== null && ` · 10-min avg ${pct(stats.cpuAvgPercent)}`}
      </div>

      {issues.length > 0 && (
        <ul className="col-span-2 space-y-0.5 pt-0.5">
          {issues.map((i) => (
            <li
              key={i.kind}
              className={cn('flex items-start gap-1 text-[10px] leading-snug', i.severity === 'critical' ? 'text-red-400' : 'text-amber-400')}
            >
              <AlertTriangle className="h-3 w-3 shrink-0 mt-px" />
              <span>{i.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
