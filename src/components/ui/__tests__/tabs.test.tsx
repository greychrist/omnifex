// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { Tabs, TabsList, TabsTrigger } from '../tabs';

afterEach(cleanup);

function Framed() {
  const [value, setValue] = React.useState('a');
  return (
    <Tabs value={value} onValueChange={setValue} variant="framed">
      <TabsList>
        <TabsTrigger value="a">Alpha</TabsTrigger>
        <TabsTrigger value="b">Beta</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
const renderFramed = () => render(<Framed />);

describe('Tabs framed variant', () => {
  it('rings the selected tab like the window tab strip, and nothing else', () => {
    renderFramed();
    const alpha = screen.getByRole('tab', { name: 'Alpha' });
    const beta = screen.getByRole('tab', { name: 'Beta' });
    expect(alpha.getAttribute('aria-selected')).toBe('true');
    expect(alpha.style.boxShadow).toContain('inset');
    expect(beta.style.boxShadow).toBe('none');
    fireEvent.click(beta);
    expect(beta.style.boxShadow).toContain('inset');
    expect(alpha.style.boxShadow).toBe('none');
  });
});
