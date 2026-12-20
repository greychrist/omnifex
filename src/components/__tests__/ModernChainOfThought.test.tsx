// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import type { JsonlNode } from '@/types/jsonl';
import type { WorkEntry } from '@/lib/modernGrouping';

vi.mock('@/hooks/useLayoutMode', () => ({ useLayoutMode: () => ({ touch: false }) }));
// The diff and markdown read the theme; no ThemeProvider here.
vi.mock('@/hooks', async (orig) => ({
  ...(await orig<typeof import('@/hooks')>()),
  useTheme: () => ({ theme: 'gray', setTheme: () => {}, isLoading: false }),
}));

const openSignInLink = vi.fn(async () => {});
vi.mock('@/lib/signInBrowser', () => ({ openSignInLink: (...a: unknown[]) => openSignInLink(...(a as [])) }));

import type * as React from 'react';
import { ChainOfThought } from '@/components/transcript-modern/ChainOfThought';
import { MessageRenderingPreviewProvider } from '@/contexts/MessageRenderingContext';
import { createDefaultConfig, type ModernStyle } from '@/lib/messageRenderingConfig';

afterEach(() => { cleanup(); });

const ctx = { lookupsFor: () => ({}) as never, tabId: 't' };
const node = (id: string) => ({ kind: 'assistant', raw: { uuid: id } }) as unknown as JsonlNode;

function tool(name: string, input: Record<string, unknown>, resultText?: string, status: 'done' | 'error' | 'pending' = 'done'): WorkEntry {
  return { type: 'tool', key: name + JSON.stringify(input), node: node(name), id: name, name, input, status, resultText, ...(resultText !== undefined ? { resultNode: node(name + '-r') } : {}) };
}
const thought: WorkEntry = { type: 'thinking', key: 'th', node: node('th'), text: 'hmm', ms: null, tokens: null };

function open(entries: WorkEntry[]) {
  const r = render(<ChainOfThought entries={entries} nodes={[]} live={false} ctx={ctx} />);
  fireEvent.click(screen.getByRole('button', { name: /Worked in/ }));
  return r;
}

const kindOf = (title: RegExp) =>
  screen.getByText(title).closest('[data-slot="trace-line"]')!.querySelector('[data-step-kind]')!.getAttribute('data-step-kind');

describe('Modern chain of thought — shadcn Trace steps', () => {
  it('gives each step the icon of its action, not a status check', () => {
    open([
      thought,
      tool('Bash', { command: 'npm test' }, 'ok'),
      tool('Read', { file_path: '/a/c.ts' }, 'x'),
      tool('Edit', { file_path: '/a/x.ts', old_string: 'a', new_string: 'b' }, 'ok'),
      tool('Bash', { command: 'git commit -m wip' }, 'ok'),
    ]);
    expect(kindOf(/^Thought/)).toBe('thought');
    expect(kindOf(/^Ran npm test/)).toBe('command');
    expect(kindOf(/^Read c\.ts/)).toBe('read');
    expect(kindOf(/^Edited x\.ts/)).toBe('edit');
    expect(kindOf(/^Ran git commit/)).toBe('commit');
    document.querySelectorAll('[data-step]').forEach((step) => {
      expect(step.querySelector('.lucide-circle-check, .lucide-circle-alert')).toBeNull();
    });
  });

  it('opens a command onto its output alone, with the description as the tooltip', () => {
    open([tool('Bash', { command: 'pnpm --version', description: 'Check pnpm' }, '10.18.0')]);
    const trigger = screen.getByRole('button', { name: /Ran pnpm --version/ });
    expect(trigger).toHaveAttribute('title', 'Check pnpm');
    fireEvent.click(trigger);
    const out = screen.getByText('10.18.0');
    expect(out.closest('[data-step-output]')).toHaveAttribute('data-tone', 'default');
    expect(screen.queryByText('Tool Call')).toBeNull();
    expect(screen.queryByText(/tool-use/)).toBeNull();
  });

  it('draws a failure red and says so in the title', () => {
    open([tool('Bash', { command: 'pnpm install --frozen-lockfile' }, 'ERR_PNPM_OUTDATED_LOCKFILE', 'error')]);
    const trigger = screen.getByRole('button', { name: /Failed to run pnpm install/ });
    expect(trigger.querySelector('[data-slot="trace-line"]')).toHaveAttribute('data-status', 'error');
    fireEvent.click(trigger);
    expect(screen.getByText('ERR_PNPM_OUTDATED_LOCKFILE').closest('[data-step-output]')).toHaveAttribute('data-tone', 'error');
  });

  it('a read has nothing to open: its title says what was read', () => {
    open([tool('Read', { file_path: '/a/c.ts' }, '1\tconst x = 1')]);
    expect(screen.queryByRole('button', { name: /Read c\.ts/ })).toBeNull();
    expect(screen.getByText('Read c.ts')).toBeInTheDocument();
  });

  it('opens an edit onto its diff', () => {
    open([tool('Edit', { file_path: '/a/x.ts', old_string: 'const oldName = 1', new_string: 'const newName = 1' }, 'ok')]);
    fireEvent.click(screen.getByRole('button', { name: /Edited x\.ts/ }));
    expect(screen.getAllByText(/oldName/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/newName/).length).toBeGreaterThan(0);
  });

  it('opens a web search onto the sources it used, as links', () => {
    const text = 'Links: [{"title":"pnpm install","url":"https://pnpm.io/cli/install"}]';
    open([tool('WebSearch', { query: 'pnpm' }, text)]);
    fireEvent.click(screen.getByRole('button', { name: /Searched the web/ }));
    expect(screen.getByRole('link', { name: /pnpm install/ })).toHaveAttribute('href', 'https://pnpm.io/cli/install');
  });

  it("opens a web search's source in the browser chosen for the session's account", () => {
    const text = 'Links: [{"title":"pnpm install","url":"https://pnpm.io/cli/install"}]';
    render(<ChainOfThought entries={[tool('WebSearch', { query: 'pnpm' }, text)]} nodes={[]} live={false} ctx={{ ...ctx, configDir: '/Users/me/.claude-work' }} />);
    fireEvent.click(screen.getByRole('button', { name: /Worked in/ }));
    fireEvent.click(screen.getByRole('button', { name: /Searched the web/ }));
    fireEvent.click(screen.getByRole('link', { name: /pnpm install/ }));
    expect(openSignInLink).toHaveBeenCalledWith('https://pnpm.io/cli/install', '/Users/me/.claude-work');
  });

  it('opens a subagent onto its reply', () => {
    open([tool('Agent', { description: 'Review the diff' }, 'Looks good.')]);
    fireEvent.click(screen.getByRole('button', { name: /Review the diff/ }));
    expect(screen.getByText('Looks good.')).toBeInTheDocument();
  });

  it('keeps copy and raw JSON on every step, read included', () => {
    open([tool('Read', { file_path: '/a/c.ts' }, 'x'), tool('Bash', { command: 'ls' }, 'a')]);
    const steps = document.querySelectorAll('[data-step]');
    expect(steps).toHaveLength(2);
    steps.forEach((s) => {
      expect(within(s as HTMLElement).getByRole('button', { name: /Copy/ })).toBeInTheDocument();
      expect(within(s as HTMLElement).getByRole('button', { name: /raw JSON/i })).toBeInTheDocument();
    });
  });

  it('drops the blank lines a thought ends with, so it has no gap under it', () => {
    const trailing: WorkEntry = { ...thought, key: 'tt', text: 'I will grep for it.\n\n' };
    render(<ChainOfThought entries={[trailing]} nodes={[]} live={false} ctx={ctx} />);
    fireEvent.click(screen.getByRole('button', { name: /^Thought/ }));
    const body = screen.getByText(/I will grep for it\./);
    expect(body.textContent).toBe('I will grep for it.');
  });

  it('sets an opened thought brighter than the muted step chrome', () => {
    open([thought, tool('Bash', { command: 'npm test' }, 'ok')]);
    fireEvent.click(screen.getByRole('button', { name: /^Thought/ }));
    const body = screen.getByText('hmm');
    expect(body).not.toHaveClass('text-muted-foreground');
    expect(body.className).toMatch(/text-foreground/);
  });

  it('opens a Skill step onto the skill body, in the skill card colors and corner radius', () => {
    const skill = { ...tool('Skill', { skill: 'omnifex-release' }, 'Launching skill: omnifex-release'), skillBody: 'Base directory for this skill: /x\n\n# OmniFex Release\n\nShip it.' } as WorkEntry;
    open([skill]);
    fireEvent.click(screen.getByRole('button', { name: /Used omnifex-release/ }));
    expect(screen.queryByText('Launching skill: omnifex-release')).toBeNull();
    const box = screen.getByText('Ship it.').closest('[data-skill-body]') as HTMLElement;
    expect(box).not.toBeNull();
    expect(box.style.borderRadius).toBe('12px');
    expect(box.style.borderColor).not.toBe('');
    expect(within(box).getByText('Skill: OmniFex Release')).toBeInTheDocument();
  });

  it('sets step icons in a bordered chip, brighter than the muted step titles', () => {
    open([thought, tool('Bash', { command: 'npm test' }, 'ok')]);
    document.querySelectorAll('[data-step-kind]').forEach((icon) => {
      expect(icon.className).toMatch(/text-foreground\/85/);
      expect(icon).toHaveClass('border', 'rounded-md');
    });
    expect(document.querySelectorAll('[data-step-kind]').length).toBe(2);
  });

  it('lets a failed step turn its icon chip red, over the brighter default', () => {
    open([tool('Grep', { pattern: 'x' }, 'No such file or directory', 'error')]);
    const icon = document.querySelector('[data-step-kind]')!;
    expect(icon.closest('[data-status="error"]')).not.toBeNull();
    expect(icon.className).toMatch(/in-data-\[status=error\]:text-destructive/);
    // Red via `.modern-step-icon` in styles.css: border-color utilities lose to the
    // unlayered `* { border-color }` rule.
    expect(icon).toHaveClass('modern-step-icon');
  });

  it('stays open when the run finishes if you opened a step inside it while it was live', () => {
    const entries = [{ ...thought, text: 'reasoning here' }, tool('Bash', { command: 'npm test' }, 'ok')];
    const r = render(<ChainOfThought entries={entries} nodes={[]} live ctx={ctx} />);
    fireEvent.click(screen.getByRole('button', { name: /^Thought/ }));
    expect(screen.getByText('reasoning here')).toBeVisible();
    r.rerender(<ChainOfThought entries={entries} nodes={[]} live={false} ctx={ctx} />);
    expect(screen.getByRole('button', { name: /Worked in/ })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('reasoning here')).toBeVisible();
  });

  it('still closes a finished run nobody touched', () => {
    const entries = [thought, tool('Bash', { command: 'npm test' }, 'ok')];
    const r = render(<ChainOfThought entries={entries} nodes={[]} live ctx={ctx} />);
    r.rerender(<ChainOfThought entries={entries} nodes={[]} live={false} ctx={ctx} />);
    expect(screen.getByRole('button', { name: /Worked in/ })).toHaveAttribute('aria-expanded', 'false');
  });
});


function withModern(patch: Partial<ModernStyle>, ui: React.ReactElement) {
  const config = createDefaultConfig();
  config.modern = {
    ...config.modern,
    ...patch,
    stepIcons: { ...config.modern.stepIcons, ...patch.stepIcons },
    stepColors: { ...config.modern.stepColors, ...patch.stepColors },
  };
  return render(<MessageRenderingPreviewProvider config={config}>{ui}</MessageRenderingPreviewProvider>);
}

describe('Modern chain of thought — Settings › Chats › Modern', () => {
  it('draws each step with the icon chosen for its kind', () => {
    withModern({ stepIcons: { command: 'Bot' } as ModernStyle['stepIcons'] },
      <ChainOfThought entries={[tool('Bash', { command: 'npm test' }, 'ok')]} nodes={[]} live={false} ctx={ctx} />);
    fireEvent.click(screen.getByRole('button', { name: /Worked in/ }));
    const chip = screen.getByText(/^Ran npm test/).closest('[data-slot="trace-line"]')!.querySelector('[data-step-kind]')!;
    expect(chip.querySelector('.lucide-bot')).not.toBeNull();
  });

  it('keeps a finished run open when set to always open', () => {
    withModern({ timelineOpen: 'always' },
      <ChainOfThought entries={[tool('Bash', { command: 'npm test' }, 'ok')]} nodes={[]} live={false} ctx={ctx} />);
    expect(screen.getByText(/^Ran npm test/)).toBeInTheDocument();
  });

  it('keeps a running run folded when set to always folded', () => {
    withModern({ timelineOpen: 'never' },
      <ChainOfThought entries={[tool('Bash', { command: 'npm test' }, undefined, 'pending')]} nodes={[]} live ctx={ctx} />);
    expect(screen.queryByText(/npm test/)).toBeNull();
  });

  it('leaves thoughts out when they are hidden', () => {
    withModern({ showThoughts: false, timelineOpen: 'always' },
      <ChainOfThought entries={[thought, tool('Bash', { command: 'npm test' }, 'ok')]} nodes={[]} live={false} ctx={ctx} />);
    expect(screen.getByText(/^Ran npm test/)).toBeInTheDocument();
    expect(screen.queryByText(/^Thought/)).toBeNull();
  });

  it('draws nothing for a run that only thought, when thoughts are hidden', () => {
    const { container } = withModern({ showThoughts: false },
      <ChainOfThought entries={[thought]} nodes={[]} live={false} ctx={ctx} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('paints failures in the chosen color', () => {
    const { container } = withModern({ failedColor: '#f97316' },
      <ChainOfThought entries={[tool('Bash', { command: 'x' }, 'boom', 'error')]} nodes={[]} live={false} ctx={ctx} />);
    const root = container.querySelector('[data-slot="trace"]') as HTMLElement;
    expect(root.style.getPropertyValue('--color-destructive')).toBe('#f97316');
  });

  it('leaves the theme red alone with no color chosen', () => {
    const { container } = withModern({},
      <ChainOfThought entries={[tool('Bash', { command: 'x' }, 'boom', 'error')]} nodes={[]} live={false} ctx={ctx} />);
    const root = container.querySelector('[data-slot="trace"]') as HTMLElement;
    expect(root.style.getPropertyValue('--color-destructive')).toBe('');
  });

  it('colors a step kind\'s icon chip and the rule beside its opened body', () => {
    withModern({ timelineOpen: 'always', stepColors: { command: '#22c55e' } as ModernStyle['stepColors'] },
      <ChainOfThought entries={[tool('Bash', { command: 'npm test' }, 'ok'), tool('Grep', { pattern: 'x' }, 'hit')]} nodes={[]} live={false} ctx={ctx} />);
    const chip = screen.getByText(/^Ran npm test/).closest('[data-slot="trace-line"]')!.querySelector<HTMLElement>('[data-step-kind]')!;
    expect(chip.style.color).toBe('rgb(34, 197, 94)');
    expect(chip.style.borderColor).not.toBe('');
    expect(screen.getByText(/^Ran npm test/).closest<HTMLElement>('[data-slot="trace-title"]')!.style.color).toBe('rgb(34, 197, 94)');
    fireEvent.click(screen.getByRole('button', { name: /Ran npm test/ }));
    const rule = screen.getByText('ok').closest<HTMLElement>('[data-slot="trace-collapsible-content"] > div')!;
    expect(rule.style.borderLeftColor).toBe('rgb(34, 197, 94)');
    const other = document.querySelector<HTMLElement>('[data-step-kind="search"]')!;
    expect(other.style.color).toBe('');
    expect(other.closest('[data-slot="trace-line"]')!.querySelector<HTMLElement>('[data-slot="trace-title"]')!.style.color).toBe('');
  });

  it('colors a thought and the rule beside it', () => {
    withModern({ timelineOpen: 'always', stepColors: { thought: '#0ea5e9' } as ModernStyle['stepColors'] },
      <ChainOfThought entries={[thought]} nodes={[]} live={false} ctx={ctx} />);
    expect(document.querySelector<HTMLElement>('[data-step-kind="thought"]')!.style.color).toBe('rgb(14, 165, 233)');
    const title = document.querySelector<HTMLElement>('[data-slot="trace-title"]')!;
    expect(title.style.color).toBe('rgb(14, 165, 233)');
    expect(title.style.getPropertyValue('--modern-shimmer-color')).toBe('#0ea5e9');
    fireEvent.click(screen.getByRole('button', { name: /^Thought/ }));
    const rule = screen.getByText('hmm').closest<HTMLElement>('[data-slot="trace-collapsible-content"] > div')!;
    expect(rule.style.borderLeftColor).toBe('rgb(14, 165, 233)');
  });

  it('keeps a failed step red whatever its kind\'s color', () => {
    withModern({ timelineOpen: 'always', stepColors: { command: '#22c55e' } as ModernStyle['stepColors'] },
      <ChainOfThought entries={[tool('Bash', { command: 'x' }, 'boom', 'error')]} nodes={[]} live={false} ctx={ctx} />);
    const chip = document.querySelector<HTMLElement>('[data-step-kind="command"]')!;
    expect(chip.style.color).toBe('');
    expect(chip.closest('[data-slot="trace-line"]')!.querySelector<HTMLElement>('[data-slot="trace-title"]')!.style.color).toBe('');
    fireEvent.click(screen.getByRole('button', { name: /Failed to run x/ }));
    const rule = screen.getByText('boom').closest<HTMLElement>('[data-slot="trace-collapsible-content"] > div')!;
    expect(rule.style.borderLeftColor).toBe('');
  });
});

const resultWith = (id: string, content: unknown[]) =>
  ({ kind: 'user', raw: { uuid: id, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] } } }) as unknown as JsonlNode;

describe('Modern chain of thought — results with no text', () => {
  it('opens a tool load onto the tools it loaded, not the classic card', () => {
    const entry = {
      type: 'tool', key: 'ts', node: node('ts'), id: 'ts', name: 'ToolSearch',
      input: { query: 'select:mcp__claude-artifacts__guide,Read' }, status: 'done', resultText: '',
      resultNode: resultWith('ts', [{ type: 'tool_reference', tool_name: 'mcp__claude-artifacts__guide' }, { type: 'tool_reference', tool_name: 'Read' }]),
    } as WorkEntry;
    open([entry]);
    const trigger = screen.getByRole('button', { name: /Loaded tools/ });
    expect(trigger).toHaveTextContent('guide, Read');
    expect(trigger).not.toHaveTextContent('mcp__');
    fireEvent.click(trigger);
    expect(screen.queryByText('Tool Call')).toBeNull();
    expect(document.querySelector('[data-stub-message]')).toBeNull();
    expect(screen.getByText('claude-artifacts · guide')).toBeInTheDocument();
  });

  it('draws an image result as the image, in the Modern body', () => {
    const entry = {
      type: 'tool', key: 'sh', node: node('sh'), id: 'sh', name: 'mcp__shots__screenshot',
      input: {}, status: 'done', resultText: '',
      resultNode: resultWith('sh', [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } }]),
    } as WorkEntry;
    open([entry]);
    fireEvent.click(screen.getByRole('button', { name: /screenshot/ }));
    const img = document.querySelector('[data-step-image]') as HTMLImageElement;
    expect(img.src).toBe('data:image/png;base64,AAAA');
    expect(screen.queryByText('Tool Call')).toBeNull();
  });
});

describe('Modern chain of thought — a Claude Design run', () => {
  const A = (t: string) => `mcp__claude-artifacts__${t}`;
  const published = '<artifact-content-authored-by-others/>\n{"slug":"s","title":"Habit Tracker Today","url":"https://claude.ai/artifact/9aQk"}';

  function designRun(pending = false) {
    return [
      tool(A('guide'), { topic: 'design' }, '# Design'),
      tool(A('create_from_type'), { title: 'Habit Tracker Today' }, '{"slug":"s"}'),
      tool('Write', { file_path: '/private/tmp/x/scratchpad/habit/Main.dc.html', content: '<html>' }, 'ok'),
      pending
        ? tool(A('publish_files'), {}, undefined, 'pending')
        : tool(A('publish_files'), {}, published),
    ];
  }

  it('folds the run into one Design step with the palette icon and a link to the page', () => {
    open(designRun());
    const steps = document.querySelectorAll('[data-step]');
    expect(steps).toHaveLength(1);
    const chip = screen.getByText(/^Designed Habit Tracker Today/).closest('[data-slot="trace-line"]')!.querySelector('[data-step-kind]')!;
    expect(chip).toHaveAttribute('data-step-kind', 'design');
    expect(chip.querySelector('.lucide-palette')).not.toBeNull();
    const link = screen.getByRole('link', { name: /Open in Claude/ });
    expect(link).toHaveAttribute('href', 'https://claude.ai/artifact/9aQk');
    expect(screen.queryByText(/Read the design guide/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Designed Habit Tracker Today/ }));
    expect(screen.getByText(/Read the design guide/)).toBeInTheDocument();
    expect(screen.getByText(/^Wrote Main\.dc\.html/)).toBeInTheDocument();
  });

  it('says Designing while the run is live, with no link yet', () => {
    render(<ChainOfThought entries={designRun(true)} nodes={[]} live ctx={ctx} />);
    expect(screen.getByText(/^Designing Habit Tracker Today/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open in Claude/ })).toBeNull();
  });

  it('says Worked on when the run ended without publishing', () => {
    open([tool(A('create_from_type'), { title: 'Habit Tracker Today' }, '{"slug":"s"}'), tool(A('guide'), { topic: 'design' }, '# D')]);
    expect(screen.getByText(/^Worked on Habit Tracker Today/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Open in Claude/ })).toBeNull();
  });

  it('opens the page in the browser chosen for the session\'s account', () => {
    render(<ChainOfThought entries={designRun()} nodes={[]} live={false} ctx={{ ...ctx, configDir: '/Users/me/.claude-work' }} />);
    fireEvent.click(screen.getByRole('button', { name: /Worked in/ }));
    fireEvent.click(screen.getByRole('link', { name: /Open in Claude/ }));
    expect(openSignInLink).toHaveBeenCalledWith('https://claude.ai/artifact/9aQk', '/Users/me/.claude-work');
  });

  it('puts the link on the title line, after the name and before the step count', () => {
    open(designRun());
    const title = screen.getByText(/^Designed Habit Tracker Today/);
    const link = screen.getByRole('link', { name: /Open in Claude/ });
    const count = screen.getByText('4 steps');
    const row = link.closest('[data-design-line]');
    expect(row).not.toBeNull();
    expect(row).toContainElement(title);
    expect(row).toContainElement(count);
    expect(title.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.closest('button')).toBeNull();
    expect(link).toHaveClass('rounded-md', 'border', 'text-xs');
    fireEvent.click(count);
    expect(screen.getByText(/Read the design guide/)).toBeInTheDocument();
  });
});

