import { Segmented } from "./Segmented";
import React from "react";
import { Undo2 } from "lucide-react";
import {
  DEFAULT_MODERN,
  DEFAULT_REMOTE_NOTE,
  MODERN_DEFAULT_COLORS,
  MODERN_PERCENT_MAX,
  modernCssVars,
  type MessageRenderingConfig,
  type ModernAnswerStyle,
  type ModernStyle,
  type TimelineOpen,
} from "@/lib/messageRenderingConfig";
import type { JsonlNode } from "@/types/jsonl";
import type { ModernItem } from "@/lib/modernGrouping";
import { MessageRenderingPreviewProvider } from "@/contexts/MessageRenderingContext";
import { ModernTranscriptItem, type ModernRowContext } from "@/components/transcript-modern/ModernTranscriptItem";
import type { TurnFooter } from "@/lib/modernTurnFooter";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SettingRow, SettingsCard } from "@/components/ui/settings-card";
import { ColorField } from "./ColorField";

const TIMELINE_OPTIONS: { value: TimelineOpen; label: string }[] = [
  { value: "while-running", label: "While running" },
  { value: "always", label: "Always" },
  { value: "never", label: "Never (folded)" },
];

const ANSWER_STYLE_OPTIONS: { value: ModernAnswerStyle; label: string }[] = [
  { value: "card", label: "Card" },
  { value: "line", label: "Line" },
];


function PercentField({ name, label, value, builtIn, disabled = false, onChange }: {
  name: string;
  label: string;
  value: number;
  builtIn: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}) {
  const what = label.toLowerCase();
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={MODERN_PERCENT_MAX}
          step={5}
          value={value}
          aria-label={`${name} ${what}`}
          disabled={disabled}
          onChange={(e) => { onChange(parseInt(e.target.value, 10)); }}
          className="min-w-0 flex-1 cursor-pointer accent-foreground disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span className="w-9 text-right font-mono text-xs text-muted-foreground">{value}%</span>
      </div>
      {value !== builtIn ? (
        <button
          type="button"
          onClick={() => { onChange(builtIn); }}
          className="inline-flex w-fit items-center gap-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
          aria-label={`Reset ${name.toLowerCase()} ${what}`}
        >
          <Undo2 className="h-3 w-3" />
          Reset to {builtIn}%
        </button>
      ) : (
        <span className="text-[11px] italic text-muted-foreground/70">built-in</span>
      )}
    </div>
  );
}

function None() {
  return (
    <>
      <span aria-hidden="true" className="text-xs text-muted-foreground/60">—</span>
      <span className="sr-only">None</span>
    </>
  );
}

const COLOR_COLUMNS = ["User prompt", "Answer card", "Failed step"] as const;

function MatrixRow({ label, cells }: { label: string; cells: [React.ReactNode, React.ReactNode, React.ReactNode] }) {
  return (
    <tr className="border-t border-border/70 first:border-t-0">
      <th scope="row" className="py-2 pr-2.5 text-left align-middle text-[13px] font-medium text-foreground/90">{label}</th>
      {cells.map((cell, i) => (
        <td key={COLOR_COLUMNS[i]} className="min-w-0 px-1.5 py-2 align-middle">{cell ?? <None />}</td>
      ))}
    </tr>
  );
}

const node = (uuid: string) => ({ kind: "assistant", raw: { uuid } }) as unknown as JsonlNode;

const SAMPLE_ITEMS: ModernItem[] = [
  { kind: "prompt", key: "p", node: node("p"), text: "Why does the composer jump while I type?" },
  {
    kind: "work",
    key: "w",
    nodes: [],
    entries: [
      { type: "thinking", key: "t", node: node("t"), text: "The textarea's min-height animates…", ms: 3000, tokens: null },
      { type: "tool", key: "r", node: node("r"), id: "r", name: "Read", input: { file_path: "src/components/FloatingPromptInput.tsx" }, status: "done" },
      { type: "tool", key: "g", node: node("g"), id: "g", name: "Grep", input: { pattern: "scrollHeight" }, status: "done" },
      { type: "tool", key: "e", node: node("e"), id: "e", name: "Edit", input: { file_path: "src/components/FloatingPromptInput.tsx", old_string: "a", new_string: "b" }, status: "done" },
      { type: "tool", key: "b", node: node("b"), id: "b", name: "Bash", input: { command: "npm test" }, status: "error" },
    ],
  },
  {
    kind: "text",
    key: "a",
    node: node("a"),
    text: "Its height **animated** on every new line, so for 150ms the box was shorter than its text. The height no longer animates.",
  },
];

const SAMPLE_CTX: ModernRowContext = { tabId: "settings-modern-sample" };

const SAMPLE_FOOTER: TurnFooter = { ms: 252_000, steps: 4, usd: 0.38 };

function RemoteNoteField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <SettingRow label="Remote prompt note" htmlFor="modern-remote-note" help="Shown above a prompt sent from claude.ai.">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id="modern-remote-note"
          value={value}
          placeholder={DEFAULT_REMOTE_NOTE}
          onChange={(e) => { onChange(e.target.value); }}
          className="h-8 w-60 max-w-full text-xs"
        />
        {value !== DEFAULT_REMOTE_NOTE ? (
          <button
            type="button"
            onClick={() => { onChange(DEFAULT_REMOTE_NOTE); }}
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
            aria-label="Reset remote prompt note"
          >
            <Undo2 className="h-3 w-3" />
            Reset to built-in
          </button>
        ) : (
          <span className="text-[11px] italic text-muted-foreground/70">built-in</span>
        )}
      </div>
    </SettingRow>
  );
}

const SAMPLE_ORIGIN_OPTIONS: { value: "local" | "remote"; label: string }[] = [
  { value: "local", label: "Typed here" },
  { value: "remote", label: "From claude.ai" },
];

export const ModernSample: React.FC<{ config: MessageRenderingConfig }> = ({ config }) => {
  const [origin, setOrigin] = React.useState<"local" | "remote">("local");
  const items = origin === "remote"
    ? SAMPLE_ITEMS.map((item) => (item.kind === "prompt" ? { ...item, remote: true } : item))
    : SAMPLE_ITEMS;
  const vars = Object.fromEntries(
    Object.entries(modernCssVars(config.modern)).filter(([, v]) => v !== null),
  ) as React.CSSProperties;
  return (
    <MessageRenderingPreviewProvider config={config}>
      <div className="space-y-3">
      <Segmented label="Sample prompt" value={origin} options={SAMPLE_ORIGIN_OPTIONS} onChange={setOrigin} />
      <div
        role="region"
        aria-label="Modern sample"
        className="modern-format space-y-4 rounded-md border border-border bg-background px-4 pt-10 pb-0"
        style={vars}
      >
        {items.map((item) => (
          <ModernTranscriptItem key={item.key} item={item} live={false} ctx={SAMPLE_CTX} footer={item.key === "a" ? SAMPLE_FOOTER : undefined} />
        ))}
      </div>
      </div>
    </MessageRenderingPreviewProvider>
  );
};

interface ModernEditorProps {
  config: MessageRenderingConfig;
  onChange: (next: ModernStyle) => void;
}

export const ModernEditor: React.FC<ModernEditorProps> = ({ config, onChange }) => {
  const m = config.modern;
  const patch = (p: Partial<ModernStyle>) => { onChange({ ...m, ...p }); };
  const promptOff = !m.promptColorEnabled || m.promptStyle === "line";
  const answerOff = !m.answerCardColorEnabled || m.answerStyle === "line";

  return (
    <div data-testid="modern-editor" className="flex flex-col gap-4">
      <SettingsCard title="Work timeline" description="Thoughts and tool calls between prompt and answer.">
        <SettingRow label="Open">
          <Segmented
            label="Work timeline open"
            value={m.timelineOpen}
            options={TIMELINE_OPTIONS}
            onChange={(v) => { patch({ timelineOpen: v }); }}
          />
        </SettingRow>
        <SettingRow label="Show thoughts">
          <Switch
            aria-label="Show thoughts"
            checked={m.showThoughts}
            onCheckedChange={(v) => { patch({ showThoughts: v }); }}
          />
        </SettingRow>
      </SettingsCard>

      <SettingsCard title="Colors" description="Saturation, brightness and shadow apply to the Card style.">
        <table className="w-full table-fixed border-collapse">
          <colgroup>
            <col className="w-[6.875rem]" />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <td />
              {COLOR_COLUMNS.map((name) => (
                <th key={name} scope="col" className="px-1.5 pt-1 pb-1.5 text-left text-xs font-medium text-foreground">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <MatrixRow
              label="Color"
              cells={[
                <ColorField
                  key="prompt"
                  name="User prompt"
                  unsetLabel="built-in blue"
                  fallback={MODERN_DEFAULT_COLORS.prompt}
                  value={m.promptTint}
                  onChange={(v) => { patch({ promptTint: v }); }}
                  disabled={!m.promptColorEnabled}
                />,
                <ColorField
                  key="answer"
                  name="Answer card"
                  unsetLabel="built-in green"
                  fallback={MODERN_DEFAULT_COLORS.answerCard}
                  value={m.answerCardColor}
                  onChange={(v) => { patch({ answerCardColor: v }); }}
                  disabled={!m.answerCardColorEnabled}
                />,
                <ColorField
                  key="failed"
                  name="Failed step"
                  unsetLabel="theme red"
                  fallback={MODERN_DEFAULT_COLORS.failed}
                  value={m.failedColor}
                  onChange={(v) => { patch({ failedColor: v }); }}
                />,
              ]}
            />
            <MatrixRow
              label="Enabled"
              cells={[
                <Switch key="prompt" aria-label="User prompt color enabled" checked={m.promptColorEnabled} onCheckedChange={(v) => { patch({ promptColorEnabled: v }); }} />,
                <Switch key="answer" aria-label="Answer card color enabled" checked={m.answerCardColorEnabled} onCheckedChange={(v) => { patch({ answerCardColorEnabled: v }); }} />,
                null,
              ]}
            />
            <MatrixRow
              label="Style"
              cells={[
                <Segmented key="prompt" label="User prompt style" value={m.promptStyle} options={ANSWER_STYLE_OPTIONS} onChange={(v) => { patch({ promptStyle: v }); }} />,
                <Segmented key="answer" label="Answer style" value={m.answerStyle} options={ANSWER_STYLE_OPTIONS} onChange={(v) => { patch({ answerStyle: v }); }} />,
                null,
              ]}
            />
            <MatrixRow
              label="Saturation"
              cells={[
                <PercentField key="prompt" name="User prompt" label="Saturation" value={m.promptSaturation} builtIn={DEFAULT_MODERN.promptSaturation} disabled={promptOff} onChange={(v) => { patch({ promptSaturation: v }); }} />,
                <PercentField key="answer" name="Answer card" label="Saturation" value={m.answerCardSaturation} builtIn={DEFAULT_MODERN.answerCardSaturation} disabled={answerOff} onChange={(v) => { patch({ answerCardSaturation: v }); }} />,
                null,
              ]}
            />
            <MatrixRow
              label="Brightness"
              cells={[
                <PercentField key="prompt" name="User prompt" label="Brightness" value={m.promptBrightness} builtIn={DEFAULT_MODERN.promptBrightness} disabled={promptOff} onChange={(v) => { patch({ promptBrightness: v }); }} />,
                <PercentField key="answer" name="Answer card" label="Brightness" value={m.answerCardBrightness} builtIn={DEFAULT_MODERN.answerCardBrightness} disabled={answerOff} onChange={(v) => { patch({ answerCardBrightness: v }); }} />,
                null,
              ]}
            />
            <MatrixRow
              label="Drop shadow"
              cells={[
                <Switch key="prompt" aria-label="User prompt drop shadow" checked={m.promptShadow} disabled={promptOff} onCheckedChange={(v) => { patch({ promptShadow: v }); }} />,
                <Switch key="answer" aria-label="Answer card drop shadow" checked={m.answerCardShadow} disabled={answerOff} onCheckedChange={(v) => { patch({ answerCardShadow: v }); }} />,
                null,
              ]}
            />
          </tbody>
        </table>
        <div className="border-t border-border/70">
          <RemoteNoteField value={m.remoteNote} onChange={(v) => { patch({ remoteNote: v }); }} />
        </div>
      </SettingsCard>
    </div>
  );
};
