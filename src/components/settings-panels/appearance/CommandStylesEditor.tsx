import React, { useState } from "react";
import { Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingsCard } from "@/components/ui/settings-card";
import { accentColor, RecordLine } from "@/components/transcript-modern/RecordLine";
import { cn } from "@/lib/utils";
import { normalizeCommandName, VALUE_COLORED_COMMANDS, type CommandStyle } from "@/lib/commandStyles";
import type { IconName } from "@/lib/messageRenderingConfig";
import { COMMAND_ICONS, slashCommandLine } from "@/lib/modernLines";
import { EFFORT_OPTIONS } from "@/lib/sessionDefaultOptions";
import { ColorField } from "./ColorField";
import { IconPicker } from "./IconPicker";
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
const ROW = "flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border/70 py-2";

function ValueColoredRow({ name, base }: { name: string; base: BaseStyle }) {
  const { example, options } = VALUES[name];
  const line = slashCommandLine({ name, args: example }, base);
  return (
    <li aria-label={`/${name}`} className={ROW}>
      <span className="w-48 max-w-full px-3 font-mono text-xs">/{name}</span>
      <span className="flex h-9 w-44 items-center gap-2 px-3 text-sm text-muted-foreground">
        <IconRenderer name={line.icon} className="h-4 w-4 shrink-0" />
        {line.icon}
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground" title={`The color follows the ${name} you choose`}>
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
      <div className="modern-format min-w-48 flex-1">
        <RecordLine rail line={line} />
      </div>
      <span aria-hidden className="w-[38px]" />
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
      className="h-8 w-48 max-w-full font-mono text-xs"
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
          const { name, icon, color } = command;
          if (VALUE_COLORED_COMMANDS.includes(name)) return <ValueColoredRow key={name} name={name} base={base} />;
          const builtIn = BUILT_IN.includes(name);
          const line = slashCommandLine({ name }, base, commands);
          return (
            <li
              key={name}
              aria-label={`/${name}`}
              className={ROW}
            >
              {builtIn ? <span className="w-48 max-w-full px-3 font-mono text-xs">/{name}</span> : <NameField
                name={name}
                onRename={(text) => {
                  const next = accept(text, name);
                  if (!next || next === name) return false;
                  replace(name, { ...command, name: next });
                  return true;
                }}
              />}
              <div className="flex items-center gap-1.5">
                <div className="w-44">
                  <IconPicker value={line.icon} onChange={(next) => { replace(name, { ...command, icon: next }); }} />
                </div>
                <button
                  type="button"
                  aria-label={`Reset /${name} icon`}
                  title="Reset to the built-in icon"
                  disabled={!icon}
                  onClick={() => {
                    const { icon: _icon, ...rest } = command;
                    replace(name, rest);
                  }}
                  className="rounded p-1 text-muted-foreground hover:text-foreground disabled:invisible"
                >
                  <Undo2 className="h-3 w-3" />
                </button>
              </div>
              <ColorField
                name={`/${name}`}
                unsetLabel="built-in"
                value={color ?? null}
                fallback={base.accentColor}
                onChange={(next) => {
                  const { color: _color, ...rest } = command;
                  replace(name, next ? { ...rest, color: next } : rest);
                }}
              />
              <div className="modern-format min-w-48 flex-1">
                <RecordLine rail line={line} />
              </div>
              <Button
                type="button"
                disabled={builtIn}
                aria-hidden={builtIn}
                variant="ghost"
                size="sm"
                data-quiet="true"
                aria-label={`Remove /${name}`}
                title="Remove"
                onClick={() => { setProblem(null); onChange(commands.filter((c) => c.name !== name)); }}
                className={cn("text-muted-foreground hover:text-destructive", builtIn && "invisible")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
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
