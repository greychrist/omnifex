// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip-modern';

const { platformMock } = vi.hoisted(() => ({
  platformMock: { isDesktop: true, captureScreenshot: vi.fn() },
}));
vi.mock('@/lib/platform', () => ({ platform: platformMock }));

import { ScreenshotButtons } from '../ScreenshotButtons';

const show = () => render(<TooltipProvider><ScreenshotButtons /></TooltipProvider>);

beforeEach(() => {
  platformMock.isDesktop = true;
  platformMock.captureScreenshot.mockReset().mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); });

describe('ScreenshotButtons', () => {
  it.each([
    ['Screenshot to clipboard', 'clipboard'],
    ['Screenshot to edit', 'file'],
  ])('%s captures to the %s and leaves the caret in the prompt', (name, to) => {
    show();
    const button = screen.getByRole('button', { name });
    expect(fireEvent.mouseDown(button)).toBe(false);
    fireEvent.click(button);
    expect(platformMock.captureScreenshot.mock.calls).toEqual([[to]]);
  });

  it('logs why a capture failed, short enough for the error toast to show whole', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const reason = 'OmniFex needs Screen Recording permission. Turn it on in System Settings, then relaunch OmniFex.';
    platformMock.captureScreenshot.mockRejectedValue(new Error(reason));
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot to edit' }));
    await waitFor(() => { expect(error).toHaveBeenCalledWith(`Screenshot failed: ${reason}`); });
    expect(`Screenshot failed: ${reason}`.length).toBeLessThanOrEqual(120);
    error.mockRestore();
  });

  it('is absent where there is no Mac to capture', () => {
    platformMock.isDesktop = false;
    show();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
