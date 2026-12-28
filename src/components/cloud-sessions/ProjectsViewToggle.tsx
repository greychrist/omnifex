import React from 'react';
import { Cloud, Folder } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ProjectsView = 'projects' | 'cloud';

interface Props {
  view: ProjectsView;
  onChange: (view: ProjectsView) => void;
  waiting: number | null;
}

export const ProjectsViewToggle: React.FC<Props> = ({ view, onChange, waiting }) => {
  const option = (id: ProjectsView, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      aria-pressed={view === id}
      onClick={() => { onChange(id); }}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold',
        view === id ? 'bg-secondary text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
      )}
    >
      {icon}
      {label}
      {id === 'cloud' && waiting !== null && waiting > 0 && (
        <span className="rounded-full bg-primary px-1.5 text-xs leading-[18px] text-primary-foreground tabular-nums">{waiting}</span>
      )}
    </button>
  );
  return (
    <div className="inline-flex gap-0.5 rounded-lg border border-border bg-background p-0.5">
      {option('projects', <Folder className="h-4 w-4" />, 'Recent projects')}
      {option('cloud', <Cloud className="h-4 w-4" />, 'Cloud sessions')}
    </div>
  );
};
