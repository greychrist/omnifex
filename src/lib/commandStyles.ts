import type { IconName } from './messageRenderingConfig';

/** An icon or color left out keeps the built-in one. */
export interface CommandStyle {
  name: string;
  icon?: IconName;
  color?: string;
}

/** Their color says which model or level was chosen, so they cannot be restyled. */
export const VALUE_COLORED_COMMANDS: readonly string[] = ['model', 'effort'];

/** Null when it cannot be a command name. */
export function normalizeCommandName(typed: string): string | null {
  const name = typed.trim().replace(/^\//, '').replace(/\s+/g, '-').toLowerCase();
  return /^[a-z][\w:.-]*$/.test(name) ? name : null;
}

/** `/plugin:name` also matches a plain `name`, unless the full name is listed too. */
export function commandStyleFor(command: string, styles: readonly CommandStyle[]): CommandStyle | undefined {
  if (styles.length === 0) return undefined;
  const name = command.replace(/^\//, '').toLowerCase();
  if (VALUE_COLORED_COMMANDS.includes(name)) return undefined;
  const short = name.slice(name.lastIndexOf(':') + 1);
  return styles.find((s) => s.name === name) ?? styles.find((s) => s.name === short);
}
