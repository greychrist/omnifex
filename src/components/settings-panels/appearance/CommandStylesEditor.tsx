import React, { useState } from "react";
import { ChevronDown, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover } from "@/components/ui/popover";
import { SettingsCard } from "@/components/ui/settings-card";
import { accentColor, RecordLine } from "@/components/transcript-modern/RecordLine";
import { normalizeCommandName, VALUE_COLORED_COMMANDS, type CommandStyle } from "@/lib/commandStyles";
import type { IconName } from "@/lib/messageRenderingConfig";
import { COMMAND_ICONS, slashCommandLine } from "@/lib/modernLines";
import { EFFORT_OPTIONS } from "@/lib/sessionDefaultOptions";
import { ColorField } from "./ColorField";
import { IconGrid } from "./IconPicker";
import { IconRenderer } from "./iconMap";

interface BaseStyle { icon: IconName; accentColor: string }

const BUILT_IN = Object.keys(COMMAND_ICONS);
const VALUES: Readonly<Record<string, { example: string; options: readonly { id: string; label: string }[] }>> = {
  model: {
    example: "opus",
    options: [
      { id: "fable", label: "Fable" },
      { id: "opus", label: "Opus" },
      { id: "sonnet", label: "Sonnet" },
      { id: "haiku", label: "Haiku" },
    ],
  },
  effort: { example: "high", options: EFFORT_OPTIONS.claude },
};
const ROW = "grid min-h-[52px] grid-cols-[11rem_minmax(6rem,1fr)_minmax(0,1.2fr)_68px] items-center gap-x-6 border-b border-border/70 py-2";
const NAME = "truncate font-mono text-xs";
const ACTIONS = "flex items-center gap-1";
const ACTION = "flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent";

function ValueColoredRow({ name, base }: { name: string; base: BaseStyle }) {
  const { example, options } = VALUES[name];
  const line = slashCommandLine({ name, args: example }, base);
  return (
    <li aria-label={`/${name}`} className={ROW}>
      <span className={NAME}>/{name}</span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground" title={`The color follows the ${name} you choose`}>
        {options.map(({ id, label }) => (
          <span key={id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              aria-hidden
              data-value-color={label}
              className="size-2.5 rounded-full"
              style={{ backgroundColor: accentColor(slashCommandLine({ name, args: id }, base).accent) }}
            />
            {label}
          </span>
        ))}
      </span>
      <div className="modern-format min-w-0">
        <RecordLine rail line={line} />
      </div>
      <span aria-hidden className={ACTIONS} />
    </li>
  );
}

function NameField({ name, onRename }: { name: string; onRename: (typed: string) => boolean }) {
  const [text, setText] = useState(`/${name}`);
  return (
    <Input
      value={text}
      aria-label={`/${name} name`}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      onChange={(e) => { setText(e.target.value); }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onBlur={() => { if (!onRename(text)) setText(`/${name}`); }}
      // Reads as plain text until pointed at; -ml-2 keeps it in line with the fixed names. Input's inline background would beat the classes.
      style={{}}
      className="-ml-2 h-8 w-[calc(100%+0.5rem)] border-0 bg-transparent px-2 font-mono text-xs shadow-none hover:bg-accent focus:bg-background"
    />
  );
}

function StyleMenu({ command, icon, base, onChange }: {
  command: CommandStyle;
  icon: IconName;
  base: BaseStyle;
  onChange: (next: CommandStyle) => void;
}) {
  const [open, setOpen] = useState(false);
  const { name, icon: ownIcon, color: ownColor, ...rest } = command;
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      className="w-[28rem] bg-background p-3"
      trigger={
        <button
          type="button"
          aria-label={`Icon and color for /${name}`}
          className="flex h-9 items-center gap-2.5 rounded-md border border-input bg-background px-3 shadow-sm hover:bg-accent focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <IconRenderer name={icon} className="size-4" />
          <span data-swatch className="size-[18px] rounded" style={{ backgroundColor: ownColor ?? base.accentColor }} />
          <ChevronDown className="size-3.5 opacity-50" />
        </button>
      }
      content={
        <div className="flex flex-col gap-3">
          <ColorField
            name={`/${name}`}
            unsetLabel="built-in"
            value={ownColor ?? null}
            fallback={base.accentColor}
            onChange={(next) => { onChange({ ...rest, name, ...(ownIcon && { icon: ownIcon }), ...(next && { color: next }) }); }}
          />
          <IconGrid value={icon} onChange={(next) => { onChange({ ...command, icon: next }); }} />
          {ownIcon && (
            <button
              type="button"
              aria-label={`Reset /${name} icon`}
              onClick={() => { onChange({ ...rest, name, ...(ownColor && { color: ownColor }) }); }}
              className="inline-flex items-center gap-1 self-start text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              <Undo2 className="h-3 w-3" />
              Reset icon to built-in
            </button>
          )}
        </div>
      }
    />
  );
}

export const CommandStylesEditor: React.FC<{
  commands: CommandStyle[];
  base: BaseStyle;
  onChange: (next: CommandStyle[]) => void;
}> = ({ commands, base, onChange }) => {
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const rows = [
    ...BUILT_IN.map((name) => commands.find((c) => c.name === name) ?? { name }),
    ...commands.filter((c) => !BUILT_IN.includes(c.name)),
  ];

  const accept = (text: string, current?: string): string | null => {
    const name = normalizeCommandName(text);
    if (!name) {
      setProblem(`"${text.trim()}" is not a command name. Use letters, numbers, dashes and colons.`);
      return null;
    }
    if (name !== current && rows.some((c) => c.name === name)) {
      setProblem(`/${name} is already in the list.`);
      return null;
    }
    setProblem(null);
    return name;
  };

  const replace = (name: string, next: CommandStyle) => {
    if (BUILT_IN.includes(name) && !next.icon && !next.color) onChange(commands.filter((c) => c.name !== name));
    else if (commands.some((c) => c.name === name)) onChange(commands.map((c) => (c.name === name ? next : c)));
    else onChange([...commands, next]);
  };

  const add = () => {
    if (!typed.trim()) return;
    const name = accept(typed);
    if (!name) return;
    onChange([...commands, { name }]);
    setTyped("");
  };

  return (
    <SettingsCard title="Commands" description="Give a slash command its own icon and color in the chat.">
      <ul className="m-0 list-none p-0">
        {rows.map((command) => {
          const { name } = command;
          if (VALUE_COLORED_COMMANDS.includes(name)) return <ValueColoredRow key={name} name={name} base={base} />;
          const builtIn = BUILT_IN.includes(name);
          const line = slashCommandLine({ name }, base, commands);
          return (
            <li
              key={name}
              aria-label={`/${name}`}
              className={ROW}
            >
              {builtIn ? <span className={NAME}>/{name}</span> : <NameField
                name={name}
                onRename={(text) => {
                  const next = accept(text, name);
                  if (!next || next === name) return false;
                  replace(name, { ...command, name: next });
                  return true;
                }}
              />}
              <StyleMenu command={command} icon={line.icon} base={base} onChange={(next) => { replace(name, next); }} />
              <div className="modern-format min-w-0">
                <RecordLine rail line={line} />
              </div>
              <div className={ACTIONS}>
                {(command.icon ?? command.color) ? (
                  <button
                    type="button"
                    aria-label={`Reset /${name}`}
                    title="Reset to the built-in icon and color"
                    onClick={() => { replace(name, { name }); }}
                    className={`${ACTION} hover:text-foreground`}
                  >
                    <Undo2 className="size-3.5" />
                  </button>
                ) : <span aria-hidden className="size-8" />}
                {!builtIn && (
                  <button
                    type="button"
                    aria-label={`Remove /${name}`}
                    title="Remove"
                    onClick={() => { setProblem(null); onChange(commands.filter((c) => c.name !== name)); }}
                    className={`${ACTION} hover:text-destructive`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <form
        className="flex flex-wrap items-center gap-2 pt-2"
        onSubmit={(e) => { e.preventDefault(); add(); }}
      >
        <Input
          value={typed}
          aria-label="New command"
          placeholder="/mac-health"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => { setTyped(e.target.value); setProblem(null); }}
          className="h-8 w-48 max-w-full font-mono text-xs"
        />
        <Button type="submit" variant="outline" size="sm" disabled={!typed.trim()}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Add
        </Button>
        {problem && <p role="alert" className="text-xs text-destructive">{problem}</p>}
      </form>
    </SettingsCard>
  );
};
