// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { SettingsCard, SettingRow, SettingGroup } from '@/components/ui/settings-card';

afterEach(cleanup);

describe('SettingsCard', () => {
  it('draws the surface card: a titled header band over the body', () => {
    render(
      <SettingsCard title="Tabs" description="How tabs look." actions={<button type="button">Reset</button>}>
        <p>body</p>
      </SettingsCard>,
    );
    const card = screen.getByRole('region', { name: 'Tabs' });
    expect(card.className).toContain('rounded-md');
    expect(screen.getByRole('heading', { name: 'Tabs' })).toBeTruthy();
    expect(screen.getByText('How tabs look.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy();
    expect(card.querySelector('[data-settings-card-body]')?.textContent).toBe('body');
  });
});

describe('SettingRow', () => {
  it('ties the label to its control and puts the help under the control', () => {
    render(
      <SettingRow label="App font" htmlFor="font" help="The app's typeface.">
        <select id="font"><option>Inter</option></select>
      </SettingRow>,
    );
    expect(screen.getByLabelText('App font').tagName).toBe('SELECT');
    const help = screen.getByText("The app's typeface.");
    expect(help.closest('[data-setting-control]')).not.toBeNull();
  });

  it('names a row without a labelable control as a group', () => {
    render(<SettingRow label="Theme"><button type="button">Gray</button></SettingRow>);
    expect(screen.getByRole('group', { name: 'Theme' })).toBeTruthy();
  });

  it('indents the rows of a group under their parent', () => {
    render(
      <SettingGroup>
        <SettingRow label="Success" sub><span>x</span></SettingRow>
      </SettingGroup>,
    );
    expect(document.querySelector('[data-setting-group]')?.className).toContain('border-l');
    expect(document.querySelector('[data-setting-row]')?.getAttribute('data-sub')).toBe('true');
  });
});
