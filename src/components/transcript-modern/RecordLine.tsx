import * as React from 'react';
import type { LineAccent, ModernLine } from '@/lib/modernLines';
import { modelOwnColor, screenChartMode } from '@/lib/costChartPalette';
import { IconRenderer } from '@/components/settings-panels/appearance/iconMap';
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from './trace';

function Body({ line }: { line: ModernLine }) {
  return line.mono
    ? <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">{line.body}</pre>
    : <p className="whitespace-pre-wrap break-words">{line.body}</p>;
}

export function accentColor(accent: LineAccent | undefined): string | undefined {
  if (!accent) return undefined;
  if (accent.kind === 'css') return accent.color;
  return modelOwnColor(accent.model, screenChartMode()) ?? undefined;
}

/** Marks something the user did; Claude's own lines have no rail. The icon comes last so that icons line up from row to row. */
function CommandRail({ line, children }: { line: ModernLine; children: React.ReactNode }) {
  const color = accentColor(line.accent);
  return (
    <div
      data-command-rail
      className="modern-command-wash flex w-full min-w-0 items-start gap-3 rounded-r-lg"
      style={color ? { '--command-accent': color } as React.CSSProperties : undefined}
    >
      <span data-lead-in aria-hidden="true" className="modern-lead-in mt-4 h-px min-w-0 flex-1" />
      <div className="min-w-0 max-w-[80%] py-1.5">{children}</div>
      <span data-command-icon aria-hidden="true" className="modern-command-icon flex size-8 shrink-0 items-center justify-center rounded-r-lg">
        <IconRenderer name={line.icon} className="size-[18px]" />
      </span>
    </div>
  );
}

export function RecordLine({ line, rail = false }: { line: ModernLine; rail?: boolean }) {
  const content = <LineContent line={line} rail={rail} />;
  return rail ? <CommandRail line={line}>{content}</CommandRail> : content;
}

function LineContent({ line, rail }: { line: ModernLine; rail: boolean }) {
  const [open, setOpen] = React.useState(false);
  const color = accentColor(line.accent);
  const accent = color ? { color } : undefined;
  const head = (
    <TraceLine status={line.tone}>
      {!rail && <TraceIcon style={accent}><IconRenderer name={line.icon} /></TraceIcon>}
      <TraceTitle {...(rail ? { className: 'font-medium text-foreground' } : { style: accent })}>{line.title}</TraceTitle>
      {line.detail && <TraceDescription style={rail && line.tintDetail ? accent : undefined} className="min-w-0 shrink truncate">{line.detail}</TraceDescription>}
      {line.preview && !open && <TraceDescription className="min-w-0 shrink truncate">{line.preview}</TraceDescription>}
    </TraceLine>
  );
  if (!line.body) return <Trace data-record-line>{head}</Trace>;
  if (line.fold) {
    return (
      <Trace data-record-line>
        <TraceCollapsible open={open} onOpenChange={setOpen}>
          <TraceCollapsibleTrigger>{head}</TraceCollapsibleTrigger>
          {open && <TraceCollapsibleContent className={rail ? 'text-foreground/85' : undefined}><Body line={line} /></TraceCollapsibleContent>}
        </TraceCollapsible>
      </Trace>
    );
  }
  return (
    <Trace data-record-line>
      {head}
      <div className="ml-[7px] min-w-0 border-l border-border pr-1 pl-4 text-sm leading-relaxed break-words text-muted-foreground">
        <Body line={line} />
      </div>
    </Trace>
  );
}
