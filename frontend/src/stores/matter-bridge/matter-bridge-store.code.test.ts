// @vitest-environment happy-dom
import { getMatterBridgeStatus, openMatterWindow } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makePairing, makeStatus,
} from './fixtures';
import { makeStore, poll, setVisibility } from './test-helpers';
import type { MatterBridgeStatus, MatterWindow } from './types';

// The pairing code is a credential: the store keeps it while the bridge says the block is open, and no
// longer - not for whoever opens the page next, and not past its time for a bridge that stopped answering.
vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

describe('MatterBridgeStore, the code when the page is left', () => {
  it('drops the code on leaving the page, keeping the rest', async () => {
    const store = makeStore();
    await poll(store, makeStatus({ pairing: makePairing() }));
    // A store not started yet takes the code as it comes.
    expect(store.status.pairing).toEqual(makePairing());

    store.stopWatching();

    expect(store.status).toEqual(makeStatus());
  });

  it('takes no code from an answer that comes after leaving', async () => {
    const store = makeStore();
    const late = held<MatterBridgeStatus>();
    vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(late.promise);
    const polling = store.fetch();

    store.stopWatching();
    late.answer(makeStatus({ pairing: makePairing() }));
    await polling;

    expect(store.status).toBeNull();
  });

  it('drops the code brought by a request that ended after leaving', async () => {
    const store = makeStore();
    const opening = held<MatterWindow>();
    vi.mocked(openMatterWindow).mockReturnValueOnce(opening.promise);
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({ pairing: makePairing() }));
    const done = store.openWindow();

    store.stopWatching();
    opening.answer({ ok: true });
    await done;
    expect(store.status.pairing).toBeNull();

    // The block is still open on the bridge, and the next visit is told so by it.
    store.startWatching();
    await vi.waitFor(() => expect(store.status.pairing).toEqual(makePairing()));
  });
});

describe('MatterBridgeStore, the code of a bridge that went quiet', () => {
  it('keeps the code while its time runs, then drops only it', async () => {
    vi.setSystemTime(NOW);
    const store = makeStore();
    await poll(store, makeStatus({ pairing: makePairing({ closes_at: NOW + 15 * MINUTE }) }));
    vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));

    vi.setSystemTime(NOW + MINUTE);
    await store.fetch();
    expect({ unreachable: store.isUnreachable, pairing: store.status.pairing })
      .toEqual({ unreachable: true, pairing: makePairing({ closes_at: NOW + 15 * MINUTE }) });

    vi.setSystemTime(NOW + 15 * MINUTE + 1000);
    await store.fetch();
    expect(store.status).toEqual(makeStatus());
  });

  it('decides the code is over by the clock of the controller', async () => {
    // The controller is five hours ahead of the browser; its block ends a minute after the poll.
    const far = NOW + 300 * MINUTE;
    vi.setSystemTime(NOW);
    const store = makeStore();
    await poll(store, makeStatus({ now: far, pairing: makePairing({ closes_at: far + MINUTE }) }));
    vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));

    vi.setSystemTime(NOW + 2 * MINUTE);
    await store.fetch();

    expect(store.status.pairing).toBeNull();
  });

  it('drops an expired code as soon as the tab comes back', async () => {
    vi.setSystemTime(NOW);
    setVisibility('visible');
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(makeStatus({ pairing: makePairing() }));
    store.startWatching();
    await vi.waitFor(() => expect(store.isLoading).toBe(false));

    vi.setSystemTime(NOW + 16 * MINUTE);
    // The bridge is slow to answer: the old state is all the page has meanwhile.
    vi.mocked(getMatterBridgeStatus).mockClear();
    vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(held<MatterBridgeStatus>().promise);
    setVisibility('visible');

    expect(store.status.pairing).toBeNull();
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
  });
});
