// @vitest-environment happy-dom
import {
  changeMatterCode, closeMatterWindow, getMatterStatus, openMatterWindow,
} from './api';
import MatterStore, { POLL_INTERVAL_MS, STARTING_MS } from './matter-store';
import type { MatterStatus } from './types';

vi.mock('./api', () => ({
  getMatterStatus: vi.fn(),
  openMatterWindow: vi.fn(),
  closeMatterWindow: vi.fn(),
  changeMatterCode: vi.fn(),
}));

const STATUS: MatterStatus = {
  version: '1.0.0',
  paired: false,
  fabrics: [],
  pairing: {
    // Still open: a code whose time is over is not kept through a failed request.
    closes_at: Date.now() + 15 * 60 * 1000,
    manual_code: '23331712339',
    payload: 'MT:Y.K9042C00KA0648G00',
    qr_version: 'abcdef12',
  },
  devices: { configured: 2, exposed: 1, skipped: 0, config_error: null, list: [] },
};

/** happy-dom has no page lifecycle, so visibility is set by hand. */
function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('MatterStore', () => {
  let store: MatterStore;

  beforeEach(() => {
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(getMatterStatus).mockResolvedValue(STATUS);
    vi.mocked(openMatterWindow).mockReset();
    vi.mocked(openMatterWindow).mockResolvedValue({ ok: true, closes_at: 1762500000000 });
    vi.mocked(closeMatterWindow).mockReset();
    vi.mocked(closeMatterWindow).mockResolvedValue({ ok: true, closes_at: null });
    store = new MatterStore();
  });

  afterEach(() => {
    store.stopWatching();
    vi.useRealTimers();
  });

  it('starts out knowing nothing, which is not the same as knowing there is nothing', () => {
    expect(store.status).toBeNull();
    expect(store.isLoading).toBe(true);
    expect(store.isUnreachable).toBe(false);
  });

  it('keeps what the service answered', async () => {
    await store.fetch();

    expect(store.status).toEqual(STATUS);
    expect(store.isLoading).toBe(false);
    expect(store.isUnreachable).toBe(false);
  });

  it('keeps the last answer when the service stops answering', async () => {
    await store.fetch();
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await store.fetch();

    // A page that empties itself on one failed request is worse than one with a warning.
    expect(store.status).toEqual(STATUS);
    expect(store.isUnreachable).toBe(true);
    expect(store.isLoading).toBe(false);
  });

  it('stops waiting even when the first request fails', async () => {
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await store.fetch();

    expect(store.isLoading).toBe(false);
    expect(store.status).toBeNull();
  });

  it('takes a service that has just gone quiet for one that is starting, and not for long', async () => {
    vi.useFakeTimers();
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await store.fetch();
    expect([store.isUnreachable, store.isStarting]).toEqual([true, true]);

    // Still quiet when it should have come back: that is a failure, and is said as one.
    vi.advanceTimersByTime(STARTING_MS);
    await store.fetch();
    expect([store.isUnreachable, store.isStarting]).toEqual([true, false]);

    // And the count starts again after an answer.
    vi.mocked(getMatterStatus).mockResolvedValue(STATUS);
    await store.fetch();
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await store.fetch();
    expect(store.isStarting).toBe(true);
    vi.useRealTimers();
  });

  it('forgets the failure once the service answers again', async () => {
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await store.fetch();
    vi.mocked(getMatterStatus).mockResolvedValue(STATUS);
    await store.fetch();

    expect(store.isUnreachable).toBe(false);
  });

  it('asks at once and then keeps asking', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    store.startWatching();
    expect(getMatterStatus).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);

    expect(getMatterStatus).toHaveBeenCalledTimes(3);
  });

  it('does not ask while the tab is hidden', async () => {
    vi.useFakeTimers();
    store.startWatching();
    setVisibility('hidden');
    vi.mocked(getMatterStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);

    expect(getMatterStatus).not.toHaveBeenCalled();
  });

  it('asks the moment the tab comes back', async () => {
    store.startWatching();
    setVisibility('hidden');
    vi.mocked(getMatterStatus).mockClear();

    setVisibility('visible');

    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('leaves one timer behind, not two, when started twice', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    store.startWatching();
    store.startWatching();
    vi.mocked(getMatterStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('asks nothing after it is stopped', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    store.startWatching();
    store.stopWatching();
    vi.mocked(getMatterStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);
    setVisibility('visible');

    expect(getMatterStatus).not.toHaveBeenCalled();
  });

  it('opens the window and reads the state back instead of believing its own request', async () => {
    const ok = await store.openWindow();

    expect(ok).toBe(true);
    expect(openMatterWindow).toHaveBeenCalledTimes(1);
    // The window belongs to the bridge, so what /status says is the truth, not what the
    // call answered.
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
    expect(store.isChangingWindow).toBe(false);
    expect(store.hasWindowFailed).toBe(false);
  });

  it('reports a refusal, which is what a 409 while somebody is pairing looks like', async () => {
    vi.mocked(openMatterWindow).mockResolvedValue({ ok: false, closes_at: null });

    const ok = await store.openWindow();

    expect(ok).toBe(false);
    expect(store.hasWindowFailed).toBe(true);
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('reports a request that did not go through at all', async () => {
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('502'));

    expect(await store.openWindow()).toBe(false);
    expect(store.hasWindowFailed).toBe(true);
  });

  it('forgets the failure once an attempt works', async () => {
    vi.mocked(openMatterWindow).mockRejectedValueOnce(new Error('502'));
    await store.openWindow();

    await store.openWindow();

    expect(store.hasWindowFailed).toBe(false);
  });

  it('closes the window through the service and rereads the state', async () => {
    const ok = await store.closeWindow();

    expect(ok).toBe(true);
    expect(closeMatterWindow).toHaveBeenCalledTimes(1);
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('changes the code only when asked, and never as part of opening a window', async () => {
    // The code of the controller is stable: an app that remembered it keeps working.
    // Opening a window must not touch it, or a third-party "Share" screen would start
    // showing a QR that cannot pair.
    await store.openWindow();

    expect(changeMatterCode).not.toHaveBeenCalled();
  });

  it('changes the code through the service and rereads the state', async () => {
    const ok = await store.changeCode();

    expect(ok).toBe(true);
    expect(changeMatterCode).toHaveBeenCalledTimes(1);
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('is busy with the code while the code is replaced, and not with the window', async () => {
    let answer: (_value: { ok: boolean; closes_at: number | null }) => void;
    vi.mocked(changeMatterCode).mockReturnValueOnce(new Promise((resolve) => {
      answer = resolve;
    }));

    const asked = store.changeCode();
    expect([store.isRenewingCode, store.isChangingWindow]).toEqual([true, false]);

    answer({ ok: true, closes_at: null });
    await asked;
    expect(store.isRenewingCode).toBe(false);
  });

  it('reports the refusal the bridge gives while a window is open', async () => {
    vi.mocked(changeMatterCode).mockResolvedValue({ ok: false, closes_at: null });

    expect(await store.changeCode()).toBe(false);
    expect(store.hasCodeFailed).toBe(true);
  });

  it('keeps a code that was not changed apart from a window that was not opened', async () => {
    // Two places say them: the dialog of the code and the line under the button that adds
    // a fabric. One flag for both put each failure into the other's place.
    vi.mocked(changeMatterCode).mockResolvedValue({ ok: false, closes_at: null });
    await store.changeCode();
    expect([store.hasCodeFailed, store.hasWindowFailed]).toEqual([true, false]);

    vi.mocked(changeMatterCode).mockResolvedValue({ ok: true, closes_at: null });
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    await store.changeCode();
    await store.openWindow();
    expect([store.hasCodeFailed, store.hasWindowFailed]).toEqual([false, true]);
  });

  it('forgets what a dialog said of its last attempt once the dialog is closed', async () => {
    vi.mocked(changeMatterCode).mockResolvedValue({ ok: false, closes_at: null });
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    await store.changeCode();
    await store.openWindow();

    store.forgetDialogFailures();

    // The line under the button is not a dialog: it stays until the next attempt.
    expect([store.hasCodeFailed, store.hasWindowFailed]).toEqual([false, true]);
  });
});
