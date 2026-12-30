// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';

afterEach(cleanup);

describe('opening a modal layer', () => {
  it('leaves the app unmarked behind a dialog, which says it is modal itself', () => {
    render(
      <>
        <main>app</main>
        <Dialog open>
          <DialogContent><DialogTitle>Title</DialogTitle><DialogDescription>Text</DialogDescription></DialogContent>
        </Dialog>
      </>,
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('app').closest('[aria-hidden]')).toBeNull();
  });

  it('leaves the app unmarked behind an open select', () => {
    render(
      <>
        <main>app</main>
        <Select open value="a"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>
      </>,
    );
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByText('app').closest('[aria-hidden]')).toBeNull();
  });
});
