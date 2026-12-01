// @vitest-environment happy-dom
import {
  checkFabricLink, getMatterStatus, openMatterWindow, setMatterSettings, unpairFabric,
} from './api';
import MatterStore from './matter-store';
import type { MatterStatus, MatterWindow } from './types';

vi.mock('./api', () => ({
  getMatterStatus: vi.fn(),
  openMatterWindow: vi.fn(),
  setMatterSettings: vi.fn(),
  checkFabricLink: vi.fn(),
  unpairFabric: vi.fn(),
}));

const status = (): MatterStatus => ({
  version: '1.0.0',
  paired: false,
  fabrics: [],
  pairing: null,
  devices: { configured: 0, exposed: 0, skipped: 0, config_error: null, list: [] },
});

const OPEN = {
  closes_at: Date.now() + 15 * 60 * 1000,
  manual_code: '23331712339',
  payload: 'MT:Y.K9042C00KA0648G00',
  qr_version: 'abcdef12',
};

describe('MatterStore, one visit of the page and the next', () => {
  let store: MatterStore;

  beforeEach(() => {
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(getMatterStatus).mockResolvedValue(status());
    store = new MatterStore();
  });

  afterEach(() => store.stopWatching());

  it('does not show the failures of the last visit on the next one', async () => {
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    vi.mocked(setMatterSettings).mockRejectedValue(new Error('400'));
    vi.mocked(checkFabricLink).mockRejectedValue(new Error('409'));
    vi.mocked(unpairFabric).mockRejectedValue(new Error('409'));
    await store.openWindow();
    await store.setSettings({ name_in_model: false });
    await store.checkLink(3);
    await store.unpair(3);

    store.stopWatching();
    store.startWatching();

    expect([store.hasWindowFailed, store.hasSettingsFailed, store.failedCheckIndex, store.hasUnpairFailed])
      .toEqual([false, false, null, false]);
  });

  it('says the failure of a request still on its way to whoever came back', async () => {
    let fail: (_error: Error) => void = () => {};
    vi.mocked(openMatterWindow).mockReturnValue(new Promise<MatterWindow>((_resolve, reject) => {
      fail = reject;
    }));
    const opening = store.openWindow();

    store.stopWatching();
    store.startWatching();
    fail(new Error('409'));
    await opening;

    expect(store.hasWindowFailed).toBe(true);
  });

  it('does not keep the code that a request ended after the page was left brought', async () => {
    let answer: (_window: MatterWindow) => void = () => {};
    vi.mocked(openMatterWindow).mockReturnValue(new Promise<MatterWindow>((resolve) => {
      answer = resolve;
    }));
    vi.mocked(getMatterStatus).mockResolvedValue({ ...status(), pairing: OPEN });
    store.startWatching();
    const opening = store.openWindow();

    store.stopWatching();
    answer({ ok: true, closes_at: OPEN.closes_at });
    await opening;
    expect(store.status?.pairing).toBeNull();

    // The block is still open on the bridge, and the next visit is told so by it.
    store.startWatching();
    await vi.waitFor(() => expect(store.status?.pairing?.manual_code).toBe(OPEN.manual_code));
  });

  it('takes the code from a request when nobody ever started watching', async () => {
    vi.mocked(openMatterWindow).mockResolvedValue({ ok: true, closes_at: OPEN.closes_at });
    vi.mocked(getMatterStatus).mockResolvedValue({ ...status(), pairing: OPEN });

    await store.openWindow();

    expect(store.status?.pairing?.manual_code).toBe(OPEN.manual_code);
  });
});
