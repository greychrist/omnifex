// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup, screen, fireEvent, waitFor } from '@testing-library/react';

import { RemoteControlNoticeDialog } from '@/components/RemoteControlNoticeDialog';

afterEach(() => { cleanup(); });

const BRANCH = "[bridge] no default-branch evidence. Run 'git remote set-head origin -a' in the repo.";
const BRANCH_TEXT = "no default-branch evidence. Run 'git remote set-head origin -a' in the repo.";
const OTHER = '[bridge:repl] something else';
const dialog = () => screen.queryByRole('dialog');

describe('RemoteControlNoticeDialog', () => {
  it("asks for attention with Remote Control Problem over the CLI's words, without their tags", () => {
    render(<RemoteControlNoticeDialog notices={[BRANCH, OTHER]} active />);
    expect(screen.getByRole('heading', { name: 'Remote Control Problem' })).toBeTruthy();
    expect(screen.getByText(BRANCH_TEXT)).toBeTruthy();
    expect(screen.getByText('something else')).toBeTruthy();
  });

  it('stays closed without warnings, and on a tab in the background until it comes forward', () => {
    const { rerender } = render(<RemoteControlNoticeDialog notices={[]} active />);
    expect(dialog()).toBeNull();
    rerender(<RemoteControlNoticeDialog notices={[BRANCH]} active={false} />);
    expect(dialog()).toBeNull();
    rerender(<RemoteControlNoticeDialog notices={[BRANCH]} active />);
    expect(dialog()).not.toBeNull();
  });

  it('closes on OK, and opens again only for a new warning, showing just that one', async () => {
    const { rerender } = render(<RemoteControlNoticeDialog notices={[BRANCH]} active />);
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    await waitFor(() => expect(dialog()).toBeNull());
    rerender(<RemoteControlNoticeDialog notices={[BRANCH]} active />);
    expect(dialog()).toBeNull();
    rerender(<RemoteControlNoticeDialog notices={[BRANCH, OTHER]} active />);
    expect(screen.getByText('something else')).toBeTruthy();
    expect(screen.queryByText(BRANCH_TEXT)).toBeNull();
  });

  it('keeps the message on screen while the dialog animates closed', () => {
    render(<RemoteControlNoticeDialog notices={[BRANCH]} active />);
    const content = screen.getByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    // jsdom runs no animation, so the closing frame is the node Radix just detached.
    expect(content.textContent).toContain(BRANCH_TEXT);
  });

  it('copies the message for pasting into a terminal or an issue', async () => {
    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    render(<RemoteControlNoticeDialog notices={[BRANCH, OTHER]} active />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${BRANCH_TEXT}\nsomething else`));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
  });
});
