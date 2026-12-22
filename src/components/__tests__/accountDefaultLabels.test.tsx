// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { api, type SessionModelInfo } from '@/lib/api';
import { SessionControlPickers } from '@/components/SessionControlPickers';
import { SessionDefaultsRow } from '@/components/shared/SessionDefaultsRow';
import { TooltipProvider } from '@/components/ui/tooltip-modern';
import { effectiveModels, modelPickerLabel } from '@/lib/modelCatalog';
import { sessionControlSummary } from '@/lib/sessionControlSummary';
import { WORK_CATALOG, PERSONAL_CATALOG } from '@/lib/__tests__/modelCatalogFixtures';

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      listSupportedModels: vi.fn(async () => []),
      getClaudeSettings: vi.fn(async () => ({})),
      getEffortPolicy: vi.fn(async () => ({ locked: null, max: null })),
    },
  };
});

afterEach(() => { cleanup(); });

const noop = () => {};
const common = {
  engine: 'claude' as const,
  model: 'default',
  effort: 'high',
  setEffort: noop,
  permissionMode: 'auto',
  setPermissionMode: noop,
  configDir: '/cfg',
};

function renderForm(raw: SessionModelInfo[], setModel: (v: string) => void = noop) {
  vi.mocked(api.listSupportedModels).mockResolvedValue(raw);
  render(<TooltipProvider><SessionDefaultsRow {...common} setModel={setModel} /></TooltipProvider>);
  return screen.getByRole('group', { name: 'Model' });
}

describe('account default label', () => {
  it.each([
    ['work', WORK_CATALOG, 'Opus 5.5', 'claude-opus-5-5'],
    ['personal', PERSONAL_CATALOG, 'Opus 5.6', 'claude-opus-5-6'],
  ])('%s: account form, status bar, queue badge and session card agree', async (_name, raw, name, running) => {
    const field = renderForm(raw);
    await waitFor(() => { expect(within(field).getByText(`${name} *`)).toBeTruthy(); });

    for (const live of [null, running]) {
      cleanup();
      render(<SessionControlPickers {...common} setModel={noop} activeDefaultModel={live} />);
      const bar = screen.getByTestId('control-model');
      await waitFor(() => { expect(within(bar).getByText(`${name} *`)).toBeTruthy(); });
      expect(modelPickerLabel('default', raw, null, live)).toBe(`${name} *`);
      expect(sessionControlSummary({
        model: 'default', liveModel: live, accountDefaultModel: null,
        models: effectiveModels(raw), raw, effort: 'high', permissionMode: 'auto',
      })).toBe(`${name} | High | Auto Review`);
    }
  });

  it('saves the id of a named model, not "default"', async () => {
    const setModel = vi.fn();
    const field = renderForm(WORK_CATALOG, setModel);
    await waitFor(() => { expect(within(field).getByText('Opus 5.5 *')).toBeTruthy(); });
    fireEvent.click(within(field).getByRole('button'));
    fireEvent.click(screen.getByText('Opus 5.6'));
    expect(setModel).toHaveBeenCalledWith('opus');
  });
});
