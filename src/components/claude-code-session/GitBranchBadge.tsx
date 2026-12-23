import * as React from 'react';
import { GitBranch, Folder, GitCompare, Palette, RotateCcw, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isTrunkBranch } from '@/lib/branchColors';
import { GIT_FILE_STATUS_STYLE, GIT_STATUS_ORDER, hasGitChanges, summarizeGitCounts } from '@/lib/gitStatusStyle';
import type { GitStatusCounts } from '@/lib/api';
import { GitChangeCounts } from '@/components/shared/GitChangeCounts';
import { Popover } from '@/components/ui/popover';
import { ReadoutLabel } from '@/components/ui/readout-label';
import { ColorWell } from '@/components/ui/color-well';

export interface GitBranchBadgeProps {
  name: string;
  counts: GitStatusCounts;
  color: string | null;
  /** Styling only: false once the trunk has a color of its own. */
  isTrunk: boolean;
  path?: string;
  error?: string | null;
  onViewChanges?: () => void;
  onColorChange?: (color: string | null) => void;
  pinned?: boolean;
  size?: 'header' | 'bar';
  className?: string;
  icon?: LucideIcon;
  variant?: 'chip' | 'text';
  label?: string;
}

function isNearBlack(hex: string): boolean {
  const m = hex.replace('#', '');
  if (m.length !== 6) return false;
  const r = parseInt(m.slice(0, 2), 16) / 255;
  const g = parseInt(m.slice(2, 4), 16) / 255;
  const b = parseInt(m.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return L < 0.05;
}

function tildeHome(p: string): string {
  return p.replace(/^\/Users\/[^/]+/, '~');
}

export const GitBranchBadge: React.FC<GitBranchBadgeProps> = ({
  name,
  counts,
  color,
  isTrunk,
  path,
  error,
  onViewChanges,
  onColorChange,
  pinned = false,
  size = 'header',
  className,
  icon: Icon = GitBranch,
  variant = 'chip',
  label,
}) => {
  const asText = variant === 'text';
  const textSize = size === 'bar' ? 'text-[10px]' : 'text-[11px]';
  // An inline-flex trigger in the Popover's block wrapper sits ~1px high in a bar.
  const display = size === 'bar' ? 'flex' : 'inline-flex';
  const [open, setOpen] = React.useState(false);

  const summary = summarizeGitCounts(counts);
  const dirty = hasGitChanges(counts);
  const titleParts = [`Git branch: ${name}`];
  if (summary.changed > 0) titleParts.push(`${summary.changed} changed`);
  if (summary.added > 0) titleParts.push(`${summary.added} added`);
  if (summary.deleted > 0) titleParts.push(`${summary.deleted} deleted`);
  if (summary.untracked > 0) titleParts.push(`${summary.untracked} untracked`);

  const useColor = !isTrunk && color != null;
  const nearBlack = useColor && isNearBlack(color);

  const inlineStyle = asText
    ? (useColor ? { color: nearBlack ? undefined : color } : undefined)
    : useColor
    ? nearBlack
      ? { backgroundColor: '#ffffff26', color: '#ffffff', borderColor: `${color}cc` }
      : { backgroundColor: `${color}33`, color: color, borderColor: `${color}4d` }
    : undefined;

  const countIcons = <GitChangeCounts counts={counts} />;

  const badgeContent = (
    <>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label && <ReadoutLabel aria-hidden="true">{label}</ReadoutLabel>}
      <span className="truncate max-w-[24ch]">{name}</span>
      {!asText && dirty && (
        <span aria-hidden className="h-3 w-px bg-current opacity-40 mx-0.5" />
      )}
      {asText ? (
        // `!` on the border color beats the global `* { border-color }` reset.
        dirty && (
          <span data-testid="change-counts" className="inline-flex items-center gap-1 rounded-sm border border-foreground/25! bg-foreground/10 px-1 font-normal">
            {countIcons}
          </span>
        )
      ) : countIcons}
    </>
  );

  if (!path) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 px-2 py-0.5 font-mono font-medium',
          !asText && 'rounded border',
          textSize,
          !asText && isTrunk && 'bg-black text-white border-black',
          className,
        )}
        style={inlineStyle}
        title={titleParts.join(' · ')}
      >
        {badgeContent}
      </span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      side="bottom"
      className="w-80"
      trigger={
        <button
          type="button"
          className={cn(
            display,
            'items-center gap-1 font-mono font-medium cursor-pointer',
            asText
              ? 'rounded-sm px-0.5 hover:bg-foreground/10 focus:outline-none focus-visible:bg-foreground/10'
              : 'rounded border px-2 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            textSize,
            !asText && isTrunk && 'bg-black text-white border-black',
            className,
          )}
          style={inlineStyle}
          title={titleParts.join(' · ')}
        >
          {badgeContent}
        </button>
      }
      content={
        <div className="flex flex-col gap-3 text-left">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
              <GitBranch className="w-3 h-3" />
              Branch
            </div>
            <div className="font-mono text-sm text-foreground/90 break-all">
              {name}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {isTrunkBranch(name) ? 'Trunk branch' : 'Feature / topic branch'}
            </div>
          </div>

          {onColorChange && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
                <Palette className="w-3 h-3" />
                Color
              </div>
              <ColorWell label="Branch color" value={color ?? '#888888'} onCommit={onColorChange} />
              {pinned && (
                <button
                  type="button"
                  onClick={() => { onColorChange(null); }}
                  className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="w-3 h-3" />
                  Use default color
                </button>
              )}
            </div>
          )}

          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
              <Folder className="w-3 h-3" />
              Folder
            </div>
            <div className="font-mono text-xs text-foreground/90 break-all">
              {tildeHome(path)}
            </div>
            <div className="text-[10px] text-muted-foreground/70 mt-0.5 break-all">
              {path}
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
              Changes
            </div>
            {!dirty && !error ? (
              <div className="text-xs text-muted-foreground italic">Clean</div>
            ) : (
              <div className="flex flex-col gap-0.5 text-xs">
                {GIT_STATUS_ORDER.filter((kind) => counts[kind] > 0).map((kind) => {
                  const { Icon, className } = GIT_FILE_STATUS_STYLE[kind];
                  return (
                    <div key={kind} data-testid="change-kind" className={cn("flex items-center gap-1.5", className)}>
                      <Icon className="w-3 h-3" />
                      <span>{counts[kind]} {kind}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {onViewChanges && (
              <button
                type="button"
                onClick={() => { setOpen(false); onViewChanges(); }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border px-2 py-1 text-[11px] text-foreground/90 hover:bg-accent"
              >
                <GitCompare className="w-3 h-3" />
                {dirty ? 'View changes' : 'Compare branches'}
              </button>
            )}
          </div>

          {error && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-rose-400 mb-1">
                Status error
              </div>
              <div className="font-mono text-[11px] text-rose-300/90 break-all">
                {error}
              </div>
            </div>
          )}
        </div>
      }
    />
  );
};
