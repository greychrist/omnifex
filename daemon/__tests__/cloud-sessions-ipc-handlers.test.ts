import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getHandlerMap, type Services } from '../ipc/handlers';

const cloudSessions = {
  list: vi.fn(async () => []), find: vi.fn(), folders: vi.fn(async () => []), check: vi.fn(),
  pickUp: vi.fn(async () => ({ sessionId: 's', projectPath: '/p', projectId: '-p', archiveError: null })),
};
const handlers = getHandlerMap({
  cloudSessions,
  accounts: { knownConfigDirs: () => ['/known'] } as unknown as Services['accounts'],
});
beforeEach(() => { vi.clearAllMocks(); });

describe('cloud session handlers', () => {
  it('passes a pickup through, in either param style', async () => {
    const expected = { configDir: '/known', cloudSessionId: 'session_01A', projectPath: '/p', title: 'T', archive: true, expectedBranch: 'b' };
    await handlers.pick_up_cloud_session(null, expected);
    await handlers.pick_up_cloud_session(null, { config_dir: '/known', cloud_session_id: 'session_01A', project_path: '/p', title: 'T', archive: true, expected_branch: 'b' });
    expect(cloudSessions.pickUp.mock.calls).toEqual([[expected], [expected]]);
  });

  it('refuses a config dir no account owns, and a pickup with a part missing', async () => {
    await expect(handlers.pick_up_cloud_session(null, { configDir: '/other', cloudSessionId: 'session_01A', projectPath: '/p' })).rejects.toThrow(/known account/);
    await expect(handlers.cloud_session_folders(null, { configDir: '/other' })).rejects.toThrow(/known account/);
    await expect(handlers.pick_up_cloud_session(null, { configDir: '/known' })).rejects.toThrow(/required/);
    expect(cloudSessions.pickUp).not.toHaveBeenCalled();
  });

  it('passes the other calls through', async () => {
    await handlers.list_cloud_sessions(null);
    await handlers.find_cloud_session(null, { ref: 'session_01A' });
    await handlers.cloud_session_folders(null, { configDir: '/known' });
    await handlers.check_cloud_session_folder(null, { projectPath: '/p', branch: 'b' });
    expect(cloudSessions.list).toHaveBeenCalledOnce();
    expect(cloudSessions.find).toHaveBeenCalledWith('session_01A');
    expect(cloudSessions.folders).toHaveBeenCalledWith('/known', null);
    expect(cloudSessions.check).toHaveBeenCalledWith('/p', 'b');
  });
});
