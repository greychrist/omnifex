// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';

const platform = vi.hoisted(() => ({ openExternal: vi.fn(async () => {}) }));
vi.mock('@/lib/platform', () => ({ platform }));

import { RemoteControlStatusItem } from '@/components/RemoteControlStatusItem';
import { REMOTE_CONTROL_OFF, type RemoteControlState } from '@/lib/remoteControl';

const URL_1 = 'https://claude.ai/code/session_01abc';
const ON: RemoteControlState = { wanted: true, status: 'on', sessionUrl: URL_1, errorCode: null, error: null };

afterEach(() => { cleanup(); platform.openExternal.mockClear(); });

function show(state: RemoteControlState, over: { busy?: boolean; canToggle?: boolean; onToggle?: (e: boolean) => void } = {}) {
  const onToggle = over.onToggle ?? vi.fn();
  render(<RemoteControlStatusItem state={state} busy={over.busy ?? false} canToggle={over.canToggle ?? true} onToggle={onToggle} />);
  return { onToggle };
}
const open = () => { fireEvent.click(screen.getByRole('button', { name: /remote control/i })); };

describe('RemoteControlStatusItem', () => {
  it('reads remote: off in the bar and names the state for a screen reader', () => {
    show(REMOTE_CONTROL_OFF);
    expect(screen.getByTestId('remote-item-status').textContent).toBe('off');
    expect(screen.getByRole('button', { name: 'remote control: off' })).toBeTruthy();
  });

  it('shows each state in a word', () => {
    show({ ...ON, status: 'connecting' });
    expect(screen.getByTestId('remote-item-status').textContent).toBe('connecting');
    cleanup();
    show(ON);
    expect(screen.getByTestId('remote-item-status').textContent).toBe('on');
    cleanup();
    show({ ...REMOTE_CONTROL_OFF, wanted: true, status: 'error', error: 'x' });
    expect(screen.getByTestId('remote-item-status').textContent).toBe('failed');
  });

  it("wears the daemon's green, with off in red and on in the same green", () => {
    show(REMOTE_CONTROL_OFF);
    const trigger = () => screen.getByRole('button', { name: /remote control/i });
    expect(trigger().className).toContain('text-emerald-400');
    expect(trigger().querySelector('svg')?.getAttribute('class')).toContain('lucide-monitor-smartphone');
    expect(screen.getByTestId('remote-item-status').className).toContain('text-red-500');
    cleanup();
    show(ON);
    expect(trigger().className).toContain('text-emerald-400');
    expect(screen.getByTestId('remote-item-status').className).toContain('text-emerald-400');
    cleanup();
    show({ ...ON, status: 'connecting' });
    expect(screen.getByTestId('remote-item-status').className).toContain('text-amber-500');
  });

  it('the switch asks to turn it on, and off again', () => {
    const { onToggle } = show(REMOTE_CONTROL_OFF);
    open();
    fireEvent.click(screen.getByRole('switch'));
    expect(onToggle).toHaveBeenCalledWith(true);
    cleanup();
    const second = show(ON);
    open();
    expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('switch'));
    expect(second.onToggle).toHaveBeenCalledWith(false);
  });

  it('holds the switch while a toggle is in flight or there is no live session', () => {
    show(REMOTE_CONTROL_OFF, { busy: true });
    open();
    expect(screen.getByRole<HTMLButtonElement>('switch').disabled).toBe(true);
    cleanup();
    show(REMOTE_CONTROL_OFF, { canToggle: false });
    open();
    expect(screen.getByRole<HTMLButtonElement>('switch').disabled).toBe(true);
    expect(document.querySelector('[data-remote-needs-session]')).not.toBeNull();
  });

  it('shows the claude.ai link once there is one, and opens it in the browser', () => {
    show(ON);
    open();
    expect(document.querySelector('[data-remote-link]')?.textContent).toContain('claude.ai/code/session_01abc');
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(platform.openExternal).toHaveBeenCalledWith(URL_1);
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeTruthy();
  });

  it('has no link while off', () => {
    show(REMOTE_CONTROL_OFF);
    open();
    expect(document.querySelector('[data-remote-link]')).toBeNull();
  });

  it('says why a failed enable failed', () => {
    show({ ...REMOTE_CONTROL_OFF, wanted: true, status: 'error', errorCode: 'remote_control_policy_disabled', error: 'cli text' });
    open();
    expect(document.querySelector('[data-remote-error]')?.textContent).toMatch(/organization/i);
  });
});
