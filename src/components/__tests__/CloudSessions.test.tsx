// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { CloudAccountSessions, CloudSession } from '@/lib/cloudSessions';

const api = vi.hoisted(() => ({
  listCloudSessions: vi.fn(), findCloudSession: vi.fn(), cloudSessionFolders: vi.fn(),
  checkCloudSessionFolder: vi.fn(), pickUpCloudSession: vi.fn(), getHomeDirectory: vi.fn(),
}));
vi.mock('@/lib/api', () => ({ api }));
vi.mock('@/components/AccountBadge', () => ({ AccountBadge: ({ name }: { name: string }) => <span>{name}</span> }));

import { ProjectList } from '../ProjectList';
import { PickupLine } from '../transcript-modern/PickupLine';

const session = (over: Partial<CloudSession> = {}): CloudSession => ({
  id: 'session_01A', title: 'Fix it', detail: 'Tests pass', status: 'ready', repository: { owner: 'o', name: 'repo' },
  branch: 'claude/fix', lastActivityAt: new Date().toISOString(), pickedUp: null, ...over,
});
const accounts = (sessions: CloudSession[], over: Partial<CloudAccountSessions> = {}): CloudAccountSessions[] =>
  [{ account: 'Personal', configDir: '/cfg', sessions, unavailable: null, ...over }];
const PICKED = { sessionId: 'local-1', projectPath: '/Users/g/repo', projectId: '-Users-g-repo' };

const onOpen = vi.fn();
function open(isFolderOpen = () => false) {
  render(<ProjectList projects={[]} onProjectClick={() => {}} onCloudSessionOpen={onOpen} isFolderOpen={isFolderOpen} />);
  fireEvent.click(screen.getByRole('button', { name: /Cloud sessions/ }));
}
const pickUpRow = async (title = 'Fix it') => {
  const row = (await screen.findByText(title)).closest('tr')!;
  fireEvent.click(within(row).getByRole('button', { name: /Pick up here/ }));
  return screen.findByRole('dialog');
};

afterEach(() => { cleanup(); });
beforeEach(() => {
  vi.clearAllMocks();
  api.listCloudSessions.mockResolvedValue(accounts([session()]));
  api.cloudSessionFolders.mockResolvedValue([{ path: '/Users/g/repo', matches: true }, { path: '/Users/g/other', matches: false }]);
  api.checkCloudSessionFolder.mockResolvedValue({ branch: 'main', changes: [], branchPushed: true });
  api.pickUpCloudSession.mockResolvedValue({ ...PICKED, archiveError: null });
});

describe('Cloud sessions view', () => {
  it('asks the CLI only once the view is opened', async () => {
    render(<ProjectList projects={[]} onProjectClick={() => {}} onCloudSessionOpen={onOpen} />);
    expect(api.listCloudSessions).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Cloud sessions/ }));
    expect(await screen.findByText('repo · claude/fix')).toBeInTheDocument();
    expect(api.listCloudSessions).toHaveBeenCalledTimes(1);
  });

  it('has no switch where cloud sessions cannot be opened', () => {
    render(<ProjectList projects={[]} onProjectClick={() => {}} />);
    expect(screen.queryByRole('button', { name: /Cloud sessions/ })).toBeNull();
  });

  it('hides picked-up sessions until asked, then opens the local copy', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([session(), session({ id: 'session_01B', title: 'Old one', pickedUp: PICKED })]));
    open();
    await screen.findByText('Fix it');
    expect(screen.queryByText('Old one')).toBeNull();
    fireEvent.click(screen.getByLabelText('Show picked up'));
    fireEvent.click(within(screen.getByText('Old one').closest('tr')!).getByRole('button', { name: 'Open' }));
    expect(onOpen).toHaveBeenCalledWith(PICKED);
  });

  it("shows one account's refusal beside the other's sessions", async () => {
    api.listCloudSessions.mockResolvedValue([...accounts([session()]), ...accounts([], { account: 'Work', configDir: '/w', unavailable: 'Blocked by your organization.' })]);
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Blocked by your organization.');
    expect(screen.getByText('Fix it')).toBeInTheDocument();
  });

  it('says when nothing is waiting', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([]));
    open();
    expect(await screen.findByText('No cloud sessions waiting')).toBeInTheDocument();
  });

  it('picks up into the matching folder and opens it', async () => {
    open(() => true);
    const dialog = await pickUpRow();
    await within(dialog).findByText('claude/fix');
    expect(dialog).toHaveTextContent('~/repo');
    expect(dialog).toHaveTextContent('Another open session here will switch branches too.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up' }));
    await waitFor(() => { expect(onOpen).toHaveBeenCalledWith(expect.objectContaining(PICKED)); });
    expect(api.checkCloudSessionFolder).toHaveBeenCalledWith('/Users/g/repo', 'claude/fix');
    expect(api.pickUpCloudSession).toHaveBeenCalledWith({
      configDir: '/cfg', cloudSessionId: 'session_01A', projectPath: '/Users/g/repo', title: 'Fix it', archive: true, expectedBranch: 'claude/fix',
    });
  });

  it('will not pick up over changed files, and checks again on request', async () => {
    api.checkCloudSessionFolder.mockResolvedValueOnce({ branch: 'main', changes: [{ path: 'a.ts', status: 'modified' }], branchPushed: true });
    open();
    const dialog = await pickUpRow();
    expect(await within(dialog).findByText('a.ts')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Pick up' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Check again' }));
    await waitFor(() => { expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeEnabled(); });
  });

  it('asks for a folder when the session has no repository', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([session({ repository: null, branch: null })]));
    open();
    const dialog = await pickUpRow();
    const other = await within(dialog).findByRole('radio', { name: /other/ });
    expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeDisabled();
    fireEvent.click(other);
    await waitFor(() => { expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeEnabled(); });
    expect(dialog).not.toHaveTextContent('switches to');
  });

  it('says to clone a repository that is not on this Mac', async () => {
    api.cloudSessionFolders.mockResolvedValue([{ path: '/Users/g/other', matches: false }]);
    open();
    const dialog = await pickUpRow();
    expect(await within(dialog).findByText('repo isn’t on this Mac')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Pick up' })).toBeNull();
  });

  it('asks first while Claude is still working', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([session({ status: 'working' })]));
    open();
    const dialog = await pickUpRow();
    expect(dialog).toHaveTextContent('Claude is still working on this');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up anyway' }));
    await waitFor(() => { expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeEnabled(); });
  });

  it("keeps the dialog open with the CLI's reason when a pickup fails", async () => {
    api.pickUpCloudSession.mockRejectedValue(new Error('Branch not found'));
    open();
    const dialog = await pickUpRow();
    await waitFor(() => { expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeEnabled(); });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Branch not found');
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('warns when the branch is not on the remote, and leaves the original open unless told otherwise', async () => {
    api.checkCloudSessionFolder.mockResolvedValue({ branch: 'main', changes: [], branchPushed: false });
    open(() => true);
    const dialog = await pickUpRow();
    expect(await within(dialog).findByText(/isn’t on the remote/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent('stays on main');
    expect(dialog).not.toHaveTextContent('will switch branches');
    const box = within(dialog).getByRole('checkbox', { name: /Archive the original/ });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up' }));
    await waitFor(() => { expect(api.pickUpCloudSession).toHaveBeenCalledWith(expect.objectContaining({ archive: true, expectedBranch: null })); });
  });

  it('does not archive when it cannot tell whether the branch was pushed', async () => {
    api.checkCloudSessionFolder.mockResolvedValue({ branch: 'main', changes: [], branchPushed: null });
    open();
    const dialog = await pickUpRow();
    expect(await within(dialog).findByText(/Couldn’t check/)).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /Archive the original/ })).not.toBeChecked();
  });

  it('does not offer to archive by default while Claude is working', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([session({ status: 'working' })]));
    open();
    const dialog = await pickUpRow();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up anyway' }));
    expect(await within(dialog).findByRole('checkbox', { name: /Archive the original/ })).not.toBeChecked();
  });

  it('says when the original could not be archived, then opens the copy', async () => {
    api.pickUpCloudSession.mockResolvedValue({ ...PICKED, archiveError: 'Try later.' });
    open();
    const dialog = await pickUpRow();
    await waitFor(() => { expect(within(dialog).getByRole('button', { name: 'Pick up' })).toBeEnabled(); });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pick up' }));
    expect(await within(dialog).findByText(/Try later\./)).toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open session' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining(PICKED));
  });

  it('finds a session from a pasted link', async () => {
    api.listCloudSessions.mockResolvedValue(accounts([]));
    api.findCloudSession.mockResolvedValue({ account: 'Personal', configDir: '/cfg', session: session() });
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Paste a link/ }));
    fireEvent.change(screen.getByLabelText('Link'), { target: { value: 'https://claude.ai/code/session_01A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find' }));
    expect(await screen.findByText('Pick up on this Mac')).toBeInTheDocument();
    expect(api.findCloudSession).toHaveBeenCalledWith('https://claude.ai/code/session_01A');
  });
});

describe('PickupLine', () => {
  it('links to the original only when it is known', () => {
    const { rerender } = render(<PickupLine at="2026-12-28T06:55:33Z" url="https://claude.ai/code/session_01A" missingBranch={null} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://claude.ai/code/session_01A');
    rerender(<PickupLine at={null} url={null} missingBranch={{ name: 'claude/x', stayedOn: 'main' }} />);
    expect(screen.getByText(/didn’t come across/)).toHaveTextContent('main');
    expect(screen.getByText('Picked up from the cloud')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
