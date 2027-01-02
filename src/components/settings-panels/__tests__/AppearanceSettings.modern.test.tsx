// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';

vi.mock('@/lib/api', () => ({
  api: {
    getSetting: vi.fn(async () => null),
    saveSetting: vi.fn(async () => {}),
    logWriteBatch: vi.fn(async () => {}),
  },
}));
vi.mock('@/hooks/useLayoutMode', () => ({ useLayoutMode: () => ({ touch: false }) }));
vi.mock('@/hooks', async (orig) => ({
  ...(await orig<typeof import('@/hooks')>()),
  useTheme: () => ({ theme: 'gray', setTheme: () => {}, isLoading: false }),
}));

import { api } from '@/lib/api';
import { AppearanceSettings } from '../AppearanceSettings';
import { SaveStatusProvider } from '../saveStatus';
import { MessageRenderingProvider } from '@/contexts/MessageRenderingContext';

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  vi.mocked(api.getSetting).mockResolvedValue(null);
  vi.mocked(api.saveSetting).mockResolvedValue();
});
afterEach(cleanup);

function savedModern(): Record<string, unknown>[] {
  return vi.mocked(api.saveSetting).mock.calls
    .map(([, v]) => (JSON.parse(String(v)) as { modern?: Record<string, unknown> }).modern)
    .filter((m): m is Record<string, unknown> => !!m);
}

async function openModern() {
  sessionStorage.setItem('omnifex:appearance-tab', 'modern');
  render(
    <MessageRenderingProvider>
      <SaveStatusProvider>
        <AppearanceSettings setToast={vi.fn()} />
      </SaveStatusProvider>
    </MessageRenderingProvider>,
  );
  return screen.findByTestId('modern-editor');
}

function openText() {
  fireEvent.click(within(screen.getByRole('tree', { name: 'Message kinds' })).getByText('Text'));
  return screen.getByRole('region', { name: 'Text settings' });
}

function openStep(label: string) {
  const expand = screen.queryByRole('button', { name: 'Expand all' });
  if (expand) fireEvent.click(expand);
  fireEvent.click(within(screen.getByRole('tree', { name: 'Message kinds' })).getByText(label));
  return screen.getByRole('region', { name: `${label} step settings` });
}

describe('AppearanceSettings — Modern', () => {
  it('saves a command added to the Commands card', async () => {
    await openModern();
    fireEvent.change(screen.getByLabelText('New command'), { target: { value: '/mac-health' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => { expect(savedModern().at(-1)?.commands).toEqual([{ name: 'mac-health' }]); });
  });

  it('opens the Modern settings on Messages, and has no Terminal tab', async () => {
    await openModern();
    expect(screen.getByRole('tab', { name: 'Messages' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Terminal' })).toBeNull();
  });

  it('shows a sample drawn by the Modern format', async () => {
    await openModern();
    const sample = screen.getByRole('region', { name: 'Modern sample' });
    expect(sample).toHaveClass('modern-format');
    expect(sample.querySelector('.modern-prompt')).not.toBeNull();
    expect(sample.querySelector('[data-slot="trace"]')).not.toBeNull();
    expect(sample.querySelector('[data-turn-footer]')).toHaveTextContent('Done · 4m 12s · 4 steps · $0.38');
  });

  it('saves the timeline setting', async () => {
    const editor = await openModern();
    const card = within(editor).getByRole('region', { name: 'Work timeline' });
    const row = within(card).getByRole('group', { name: 'Open' });
    fireEvent.click(within(within(row).getByRole('radiogroup', { name: 'Work timeline open' })).getByRole('radio', { name: 'Always' }));
    await waitFor(() => { expect(savedModern().some((m) => m.timelineOpen === 'always')).toBe(true); });
  });

  it('saves hiding thoughts', async () => {
    const editor = await openModern();
    fireEvent.click(within(editor).getByRole('switch', { name: 'Show thoughts' }));
    await waitFor(() => { expect(savedModern().some((m) => m.showThoughts === false)).toBe(true); });
  });

  it('saves the font and the answer size', async () => {
    await openModern();
    const text = openText();
    fireEvent.click(within(text).getByRole('radio', { name: 'Chat text typeface' }));
    fireEvent.click(within(text).getByRole('radio', { name: '16px' }));
    await waitFor(() => {
      expect(savedModern().some((m) => m.font === 'content' && m.answerSize === 16)).toBe(true);
    });
  });

  it('hands the live chats its font, answer size and tint through :root', async () => {
    const editor = await openModern();
    fireEvent.click(within(openText()).getByRole('radio', { name: '16px' }));
    fireEvent.change(within(editor).getByLabelText('User prompt color hex'), { target: { value: '#22c55e' } });
    const root = document.documentElement.style;
    await waitFor(() => {
      expect(root.getPropertyValue('--modern-answer-size')).toBe('16px');
      expect(root.getPropertyValue('--modern-prompt-tint')).toBe('#22c55e');
    });
  });

  it('saves a prompt tint and a failed-step colour', async () => {
    const editor = await openModern();
    fireEvent.change(within(editor).getByLabelText('User prompt color hex'), { target: { value: '#22c55e' } });
    fireEvent.change(within(editor).getByLabelText('Failed step color hex'), { target: { value: '#f97316' } });
    await waitFor(() => {
      expect(savedModern().some((m) => m.promptTint === '#22c55e' && m.failedColor === '#f97316')).toBe(true);
    });
  });

  it('saves the answer card colour beside the other two', async () => {
    const editor = await openModern();
    fireEvent.change(within(editor).getByLabelText('Answer card color hex'), { target: { value: '#0ea5e9' } });
    await waitFor(() => { expect(savedModern().some((m) => m.answerCardColor === '#0ea5e9')).toBe(true); });
  });

  it('offers a reset to the built-in colour on each color once changed', async () => {
    const editor = await openModern();
    const fields: [string, string, string][] = [
      ['User prompt', 'built-in blue', 'promptTint'],
      ['Failed step', 'theme red', 'failedColor'],
      ['Answer card', 'built-in green', 'answerCardColor'],
    ];
    for (const [name, builtIn] of fields) {
      expect(within(editor).queryByRole('button', { name: new RegExp(`reset ${name} color`, 'i') })).toBeNull();
      expect(within(editor).getAllByText(builtIn).length).toBeGreaterThan(0);
      fireEvent.change(within(editor).getByLabelText(`${name} color hex`), { target: { value: '#123456' } });
    }
    for (const [name, builtIn, key] of fields) {
      const reset = await within(editor).findByRole('button', { name: new RegExp(`reset ${name} color`, 'i') });
      expect(reset).toHaveTextContent(`Reset to ${builtIn}`);
      fireEvent.click(reset);
      await waitFor(() => { expect(savedModern().at(-1)?.[key]).toBeNull(); });
    }
  });

  it('has a saturation and a brightness slider for each card, each with a reset once moved', async () => {
    const editor = await openModern();
    const sliders: [string, string, string, number][] = [
      ['User prompt', 'saturation', 'promptSaturation', 50],
      ['User prompt', 'brightness', 'promptBrightness', 100],
      ['Answer card', 'saturation', 'answerCardSaturation', 50],
      ['Answer card', 'brightness', 'answerCardBrightness', 100],
    ];
    for (const [name, what, key, builtIn] of sliders) {
      const slider = within(editor).getByRole('slider', { name: `${name} ${what}` });
      expect(slider).toHaveValue(String(builtIn));
      expect(slider).toHaveAttribute('max', '100');
      expect(within(editor).queryByRole('button', { name: `Reset ${name.toLowerCase()} ${what}` })).toBeNull();
      fireEvent.change(slider, { target: { value: '40' } });
      await waitFor(() => { expect(savedModern().at(-1)?.[key]).toBe(40); });
      const reset = await within(editor).findByRole('button', { name: `Reset ${name.toLowerCase()} ${what}` });
      expect(reset).toHaveTextContent(`Reset to ${String(builtIn)}%`);
      fireEvent.click(reset);
      await waitFor(() => { expect(savedModern().at(-1)?.[key]).toBe(builtIn); });
    }
    expect(within(editor).queryByRole('slider', { name: /failed step/i })).toBeNull();
  });

  it('lays the colors out as a matrix: a column per color, a row per setting, after Work timeline', async () => {
    const editor = await openModern();
    const section = within(editor).getByRole('region', { name: 'Colors' });
    const table = within(section).getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['User prompt', 'Answer card', 'Failed step']);
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(
      ['Color', 'Enabled', 'Style', 'Saturation', 'Brightness', 'Drop shadow'],
    );
    const cells = (rowName: string) => {
      const row = within(table).getByRole('rowheader', { name: rowName }).closest('tr') as HTMLElement;
      return within(row).getAllByRole('cell');
    };
    ['User prompt', 'Answer card', 'Failed step'].forEach((name, i) => {
      expect(within(cells('Color')[i]).getByLabelText(`${name} color hex`)).toBeInTheDocument();
    });
    for (const rowName of ['Enabled', 'Style', 'Saturation', 'Brightness', 'Drop shadow']) {
      const failed = cells(rowName)[2];
      expect(failed).toHaveTextContent('—');
      expect(within(failed).queryByRole('switch')).toBeNull();
      expect(within(failed).queryByRole('slider')).toBeNull();
      expect(within(failed).queryByRole('radiogroup')).toBeNull();
    }
    const note = within(section).getByRole('textbox', { name: 'Remote prompt note' });
    expect(table.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const timeline = within(editor).getByRole('region', { name: 'Work timeline' });
    expect(timeline.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('switches the user prompt between a card and a bar on the left, card by default', async () => {
    const editor = await openModern();
    const group = within(editor).getByRole('radiogroup', { name: 'User prompt style' });
    expect(within(group).getByRole('radio', { name: 'Card' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(group).getByRole('radio', { name: 'Line' }));
    await waitFor(() => { expect(savedModern().at(-1)?.promptStyle).toBe('line'); });
    expect(within(editor).getByRole('switch', { name: 'User prompt drop shadow' })).toBeDisabled();
  });

  it('switches the answer between a card and a bar on the left, card by default', async () => {
    const editor = await openModern();
    const group = within(editor).getByRole('radiogroup', { name: 'Answer style' });
    expect(within(group).getByRole('radio', { name: 'Card' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(group).getByRole('radio', { name: 'Line' }));
    await waitFor(() => { expect(savedModern().at(-1)?.answerStyle).toBe('line'); });
    expect(within(editor).getByRole('switch', { name: 'Answer card drop shadow' })).toBeDisabled();
    expect(within(editor).getByRole('slider', { name: 'Answer card saturation' })).toBeDisabled();
    expect(within(editor).getByLabelText('Answer card color hex')).not.toBeDisabled();
  });

  it('has a drop shadow switch for the prompt bubble and the answer card, on by default', async () => {
    const editor = await openModern();
    for (const [name, key] of [['User prompt', 'promptShadow'], ['Answer card', 'answerCardShadow']] as const) {
      const sw = within(editor).getByRole('switch', { name: `${name} drop shadow` });
      expect(sw).toHaveAttribute('aria-checked', 'true');
      fireEvent.click(sw);
      await waitFor(() => { expect(savedModern().at(-1)?.[key]).toBe(false); });
    }
    expect(within(editor).queryByRole('switch', { name: 'Failed step drop shadow' })).toBeNull();
  });

  it('titles each field by its name alone, and never spells it colour', async () => {
    const editor = await openModern();
    const section = within(editor).getByRole('region', { name: 'Colors' });
    for (const name of ['User prompt', 'Failed step', 'Answer card']) {
      expect(within(section).getByRole('columnheader', { name })).toBeInTheDocument();
      expect(within(section).queryByText(`${name} color`)).toBeNull();
    }
    expect(editor.textContent).not.toMatch(/colour/i);
  });

  it('has an Enabled switch under the prompt and answer card colors, on by default', async () => {
    const editor = await openModern();
    const enabledRow = within(editor).getByRole('rowheader', { name: 'Enabled' }).closest('tr') as HTMLElement;
    for (const [i, name, key] of [[0, 'User prompt', 'promptColorEnabled'], [1, 'Answer card', 'answerCardColorEnabled']] as const) {
      const box = within(within(enabledRow).getAllByRole('cell')[i]).getByRole('switch', { name: `${name} color enabled` });
      expect(box).toHaveAttribute('aria-checked', 'true');
      fireEvent.click(box);
      await waitFor(() => { expect(savedModern().at(-1)?.[key]).toBe(false); });
      expect(within(editor).getByLabelText(`${name} color hex`)).toBeDisabled();
      expect(within(editor).getByLabelText(`${name} color picker`)).toBeDisabled();
      expect(within(editor).getByRole('slider', { name: `${name} saturation` })).toBeDisabled();
      expect(within(editor).getByRole('slider', { name: `${name} brightness` })).toBeDisabled();
      const shadow = within(editor).getByRole('switch', { name: `${name} drop shadow` });
      expect(shadow).toBeDisabled();
      expect(shadow).toHaveAttribute('aria-checked', 'true');
    }
    expect(within(editor).queryByRole('switch', { name: 'Failed step color enabled' })).toBeNull();
  });

  it('stacks Work timeline, Colors and Card shape cards beside a Live preview card holding the sample', async () => {
    await openModern();
    const order = ['Work timeline', 'Colors', 'Card shape'].map((name) => screen.getByRole('region', { name }));
    expect(order[0].compareDocumentPosition(order[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order[1].compareDocumentPosition(order[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const preview = screen.getByRole('region', { name: 'Live preview' });
    expect(within(preview).getByRole('region', { name: 'Modern sample' })).toBeInTheDocument();
    expect(within(preview).getByRole('radiogroup', { name: 'Sample prompt' })).toBeInTheDocument();
    for (const card of order) expect(preview.contains(card)).toBe(false);
  });

  it('lists every kind of step under Timeline steps', async () => {
    await openModern();
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    const tree = within(screen.getByRole('tree', { name: 'Message kinds' }));
    for (const label of ['Thought', 'Command', 'Commit', 'Read', 'Edit', 'Web', 'Agent', 'Design', 'MCP tool', 'Other tool']) {
      // "Agent" is also a category.
      expect(tree.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('sets a colour for a step kind, and resets it to the built-in gray', async () => {
    await openModern();
    const step = openStep('Edit');
    expect(within(step).queryByRole('button', { name: 'Reset edit color' })).toBeNull();
    fireEvent.change(within(step).getByLabelText('Edit color picker'), { target: { value: '#22c55e' } });
    await waitFor(() => {
      expect((savedModern().at(-1)?.stepColors as Record<string, unknown> | undefined)?.edit).toBe('#22c55e');
    });
    fireEvent.click(within(openStep('Edit')).getByRole('button', { name: 'Reset edit color' }));
    await waitFor(() => {
      expect((savedModern().at(-1)?.stepColors as Record<string, unknown> | undefined)?.edit).toBeNull();
    });
  });
});


describe('Modern colors at their defaults', () => {
  it('shows each default color in its swatch, not a neutral gray', async () => {
    await openModern();
    const swatch = (name: string) => screen.getByLabelText<HTMLInputElement>(`${name} color picker`);
    expect(swatch('User prompt').value).toBe('#0053a5');
    expect(swatch('Answer card').value).toBe('#007a55');
    expect(swatch('Failed step').value).toBe('#de3b3d');
  });

  it('shows the default hex in the empty field and names it beside the field, so neither is clipped', async () => {
    await openModern();
    expect(screen.getByLabelText('User prompt color hex')).toHaveAttribute('placeholder', '#0053a5');
    expect(screen.getByText('built-in blue')).toBeInTheDocument();
  });
});

describe('Modern sample prompt origin', () => {
  it('shows the sample prompt as typed here until switched to one sent from claude.ai', async () => {
    await openModern();
    const sample = screen.getByRole('region', { name: 'Modern sample' });
    expect(sample.querySelector('[data-remote-prompt]')).toBeNull();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Sample prompt' })).getByRole('radio', { name: 'From claude.ai' }));
    expect(sample.querySelector('[data-remote-prompt]')).not.toBeNull();
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Sample prompt' })).getByRole('radio', { name: 'Typed here' }));
    expect(sample.querySelector('[data-remote-prompt]')).toBeNull();
  });

  it('saves nothing when the sample is switched', async () => {
    await openModern();
    await new Promise((r) => setTimeout(r, 0));
    const before = savedModern().length;
    fireEvent.click(screen.getByRole('radio', { name: 'From claude.ai' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(savedModern()).toHaveLength(before);
  });
});

describe('Modern remote prompt note', () => {
  it('edits the note shown above a prompt from claude.ai, saving it as typed', async () => {
    const editor = await openModern();
    const field = within(editor).getByRole('textbox', { name: 'Remote prompt note' });
    expect(field).toHaveValue('Originated on Claude.ai');
    expect(within(editor).queryByRole('button', { name: 'Reset remote prompt note' })).toBeNull();
    fireEvent.change(field, { target: { value: 'From my phone' } });
    await waitFor(() => { expect(savedModern().at(-1)?.remoteNote).toBe('From my phone'); });
    const reset = await within(editor).findByRole('button', { name: 'Reset remote prompt note' });
    expect(reset).toHaveTextContent('Reset to built-in');
    fireEvent.click(reset);
    await waitFor(() => { expect(savedModern().at(-1)?.remoteNote).toBe('Originated on Claude.ai'); });
  });
});
