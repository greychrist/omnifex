// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { CommandStylesEditor } from '../appearance/CommandStylesEditor';
import type { CommandStyle } from '@/lib/commandStyles';
import { COMMAND_ICONS } from '@/lib/modernLines';

afterEach(cleanup);

let latest: CommandStyle[] = [];
function Host({ initial }: { initial: CommandStyle[] }) {
  const [commands, setCommands] = useState(initial);
  return <CommandStylesEditor commands={commands} base={{ icon: 'Sparkles', accentColor: '#60a5fa' }} onChange={(next) => { latest = next; setCommands(next); }} />;
}
function open(initial: CommandStyle[] = []) {
  latest = initial;
  render(<Host initial={initial} />);
}
function add(text: string) {
  fireEvent.change(screen.getByLabelText('New command'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
}
const openStyle = (name: string) => { fireEvent.click(screen.getByRole('button', { name: `Icon and color for /${name}` })); };
const row = (name: string) => screen.getByRole('listitem', { name: `/${name}` });

describe('CommandStylesEditor', () => {
  it('adds a typed command and clears the field', () => {
    open();
    add('/mac-health');
    expect(latest).toEqual([{ name: 'mac-health' }]);
    expect(screen.getByLabelText('New command')).toHaveValue('');
    expect(row('mac-health').querySelector('[data-command-rail]')).toHaveTextContent('Mac health');
  });

  it('says why it refuses a bad name or a repeat', () => {
    open();
    add('a/b');
    expect(screen.getByRole('alert')).toHaveTextContent('not a command name');
    add('/Commit');
    expect(screen.getByRole('alert')).toHaveTextContent('/commit is already in the list');
    expect(latest).toEqual([]);
  });

  it('shows one button per row, and keeps the pickers in its menu', () => {
    open([{ name: 'mac-health', icon: 'HeartPulse', color: '#b51a00' }]);
    expect(screen.queryByLabelText('/mac-health color hex')).toBeNull();
    const button = screen.getByRole('button', { name: 'Icon and color for /mac-health' });
    expect(button.querySelector('svg.lucide-heart-pulse')).not.toBeNull();
    expect((button.querySelector('[data-swatch]') as HTMLElement).style.backgroundColor).toBe('rgb(181, 26, 0)');
    openStyle('mac-health');
    expect(screen.getByLabelText('/mac-health color hex')).toHaveValue('#b51a00');
  });

  it('resets icon and color together from the row, and offers that only for a changed command', () => {
    open([{ name: 'mac-health', icon: 'HeartPulse', color: '#b51a00' }, { name: 'commit', color: '#22c55e' }]);
    expect(screen.queryByRole('button', { name: 'Reset /review' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset /mac-health' }));
    expect(latest).toEqual([{ name: 'mac-health' }, { name: 'commit', color: '#22c55e' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Reset /commit' }));
    expect(latest).toEqual([{ name: 'mac-health' }]);
    expect(screen.queryByRole('button', { name: 'Reset /mac-health' })).toBeNull();
  });

  it('sets an icon and a color, and puts each back to the built-in one', () => {
    open([{ name: 'mac-health' }]);
    openStyle('mac-health');
    fireEvent.click(screen.getByRole('option', { name: /HeartPulse/ }));
    fireEvent.change(screen.getByLabelText('/mac-health color hex'), { target: { value: '#22C55E' } });
    expect(latest).toEqual([{ name: 'mac-health', icon: 'HeartPulse', color: '#22c55e' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Reset /mac-health icon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset /mac-health color' }));
    expect(latest).toEqual([{ name: 'mac-health' }]);
  });

  it('renames in place, and keeps the old name when the new one is refused', () => {
    open([{ name: 'helth', color: '#22c55e' }, { name: 'grill-me' }]);
    const rename = (from: string, to: string) => {
      const field = screen.getByLabelText(`/${from} name`);
      fireEvent.change(field, { target: { value: to } });
      fireEvent.blur(field);
    };
    rename('helth', '/mac-health');
    expect(latest).toEqual([{ name: 'mac-health', color: '#22c55e' }, { name: 'grill-me' }]);
    rename('mac-health', 'commit');
    expect(latest[0].name).toBe('mac-health');
    expect(screen.getByLabelText('/mac-health name')).toHaveValue('/mac-health');
    expect(screen.getByRole('alert')).toHaveTextContent('already in the list');
  });

  it('removes a command', () => {
    open([{ name: 'grill-me' }, { name: 'mac-health' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove /grill-me' }));
    expect(latest).toEqual([{ name: 'mac-health' }]);
  });

  it('lists the commands that come with their own icon first, with a fixed name and no remove button', () => {
    open([{ name: 'mac-health' }]);
    const names = screen.getAllByRole('listitem').map((li) => li.getAttribute('aria-label'));
    expect(names).toEqual([...Object.keys(COMMAND_ICONS).map((n) => `/${n}`), '/mac-health']);
    expect(row('commit').querySelector('button svg.lucide-git-commit-horizontal')).not.toBeNull();
    expect(screen.queryByLabelText('/commit name')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove /commit' })).toBeNull();
  });

  it('saves a built-in command only while it differs from the built-in look', () => {
    open();
    openStyle('commit');
    fireEvent.change(screen.getByLabelText('/commit color hex'), { target: { value: '#22c55e' } });
    expect(latest).toEqual([{ name: 'commit', color: '#22c55e' }]);
    expect(screen.getAllByRole('listitem', { name: '/commit' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reset /commit color' }));
    expect(latest).toEqual([]);
  });

  it('shows the real colors of /model and /effort, with nothing to edit', () => {
    open();
    for (const name of ['model', 'effort']) {
      expect(within(row(name)).queryAllByRole('button')).toEqual([]);
      expect(within(row(name)).queryAllByRole('textbox')).toEqual([]);
    }
    const dots = (name: string) => [...row(name).querySelectorAll<HTMLElement>('[data-value-color]')];
    expect(dots('model').map((d) => d.dataset.valueColor)).toEqual(['Fable', 'Opus', 'Sonnet', 'Haiku']);
    expect(dots('effort').map((d) => d.dataset.valueColor)).toEqual(['Low', 'Medium', 'High', 'Extra High', 'Max']);
    for (const name of ['model', 'effort']) {
      const colors = dots(name).map((d) => d.style.backgroundColor);
      expect(colors).not.toContain('');
      expect(new Set(colors).size).toBe(colors.length);
    }
  });
});
