// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { PermissionAskerBanner } from '../PermissionAskerBanner';

describe('PermissionAskerBanner', () => {
  afterEach(cleanup);

  it('names the asking subagent', () => {
    render(<PermissionAskerBanner asker="Security review" waiting={0} />);
    expect(screen.getByText(/Asked by/).textContent).toContain('Security review');
  });

  it('says how many more asks are waiting', () => {
    render(<PermissionAskerBanner asker={null} waiting={2} />);
    expect(screen.getByText('2 more waiting')).toBeTruthy();
  });

  it('uses the singular for one', () => {
    render(<PermissionAskerBanner asker="Security review" waiting={1} />);
    expect(screen.getByText('1 more waiting')).toBeTruthy();
  });

  it('renders nothing for a lone main-thread ask', () => {
    const { container } = render(<PermissionAskerBanner asker={null} waiting={0} />);
    expect(container.firstChild).toBeNull();
  });
});
