// @vitest-environment happy-dom
import { makeFabric } from '@/pages/integrations/matter-bridge/fixtures';
import { getMatterBridgeStatus } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, makePairing, makeStatus,
} from './fixtures';
import { makeStore, poll } from './test-helpers';

// "Time is up": a window that ran out leaves a person with a code that vanished, one that
// ended for a reason - with a new fabric or their own click. Each poll answers with the state of the bridge.
vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

// Used by several groups below: a window open until NOW + 15 minutes, and the bridge with it gone 3 s after.
const OPEN = makeStatus({ pairing: makePairing({ closes_at: NOW + 15 * MINUTE }) });
const GONE_IN_TIME = makeStatus({ now: NOW + 15 * MINUTE + 3000 });

describe('MatterBridgeStore, whether the window ran out', () => {
  it('says nothing ran out before any window was seen', async () => {
    const store = makeStore();
    await poll(store, makeStatus());
    await poll(store, makeStatus({ now: NOW + MINUTE }));

    expect(store.hasWindowExpired).toBe(false);
  });

  it.each([
    ['a minute before its time', -MINUTE, false],
    ['a second before its time, within the slack of two', -1000, true],
    ['three seconds after its time', 3000, true],
  ])('tells whether a window gone %s with nobody added ran out', async (_when, shift, isOver) => {
    const store = makeStore();
    await poll(store, OPEN);
    await poll(store, makeStatus({ now: NOW + 15 * MINUTE + shift }));

    expect(store.hasWindowExpired).toBe(isOver);
  });

  it('goes by the controller clock, five hours off the browser', async () => {
    const far = NOW + 300 * MINUTE;
    const store = makeStore();
    await poll(store, makeStatus({ now: far, pairing: makePairing({ closes_at: far + 15 * MINUTE }) }));
    await poll(store, makeStatus({ now: far + 15 * MINUTE + 3000 }));

    expect(store.hasWindowExpired).toBe(true);
  });

  it('does not call it run out when a fabric was added', async () => {
    const store = makeStore();
    await poll(store, OPEN);
    await poll(store, makeStatus({ now: NOW + 15 * MINUTE + 3000, fabrics: [makeFabric(1, 'Aqara')] }));

    expect(store.hasWindowExpired).toBe(false);
  });

  it('keeps "time is up" when a quiet bridge returns after expiry', async () => {
    vi.setSystemTime(NOW);
    const store = makeStore();
    await poll(store, OPEN);
    vi.mocked(getMatterBridgeStatus).mockRejectedValueOnce(new Error('502'));
    vi.setSystemTime(NOW + 15 * MINUTE + 1000);
    await store.fetch();

    await poll(store, makeStatus({ now: NOW + 16 * MINUTE }));

    expect(store.hasWindowExpired).toBe(true);
  });

  it('says nothing ran out to whoever returns an hour later', async () => {
    const store = makeStore();
    await poll(store, OPEN);
    store.stopWatching();

    vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({ now: NOW + 60 * MINUTE }));
    store.startWatching();
    await vi.waitFor(() => expect(store.status.now).toBe(NOW + 60 * MINUTE));

    expect(store.hasWindowExpired).toBe(false);
  });
});

describe('MatterBridgeStore, how long "time is up" stays', () => {
  it('keeps saying so over the polls that follow', async () => {
    const store = makeStore();
    await poll(store, OPEN);
    await poll(store, GONE_IN_TIME);

    await poll(store, makeStatus({ now: NOW + 16 * MINUTE }));

    expect(store.hasWindowExpired).toBe(true);
  });

  it('forgets it when the next window opens', async () => {
    const store = makeStore();
    await poll(store, OPEN);
    await poll(store, GONE_IN_TIME);

    await poll(store, makeStatus({ now: NOW + 17 * MINUTE, pairing: makePairing({ closes_at: NOW + 32 * MINUTE }) }));

    expect(store.hasWindowExpired).toBe(false);
  });

  it('takes it back when the fabric shows up a poll later', async () => {
    const store = makeStore();
    await poll(store, OPEN);
    await poll(store, GONE_IN_TIME);

    await poll(store, makeStatus({ now: NOW + 15 * MINUTE + 8000, fabrics: [makeFabric(1, 'Aqara')] }));

    expect(store.hasWindowExpired).toBe(false);
  });
});
