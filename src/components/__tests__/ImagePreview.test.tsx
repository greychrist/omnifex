// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ImagePreview } from '../ImagePreview';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const src = 'data:image/png;base64,AAAA';

describe('ImagePreview', () => {
  it('starts no exit animation, whose end would hold the backdrop on a busy page', () => {
    render(<ImagePreview images={[src]} />);
    fireEvent.click(screen.getByAltText('Preview 1'));
    const dialog = screen.getByRole('dialog');
    const overlay = document.querySelector('.fixed.inset-0');
    expect(overlay).not.toBeNull();
    for (const el of [dialog, overlay]) expect(el?.className).not.toContain('data-[state=closed]');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.fixed.inset-0')).toBeNull();
  });

  it('caps the full image against the viewport, since a percentage has no definite height to resolve against', () => {
    render(<ImagePreview images={[src]} />);
    fireEvent.click(screen.getByAltText('Preview 1'));
    const cls = screen.getByAltText('Full preview 1').className;
    expect(cls).toContain('max-h-[calc(100vh-10rem)]');
    expect(cls).not.toContain('max-h-full');
  });
});
