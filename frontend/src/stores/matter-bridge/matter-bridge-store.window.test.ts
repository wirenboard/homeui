// @vitest-environment happy-dom
import { makeFabric } from '@/pages/integrations/matter-bridge/fixtures';
import { getMatterBridgeStatus } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, makePairing, makeStatus,
} from './fixtures';
import { makeStore, poll } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

const OPEN = makeStatus({ pairing: makePairing({ closes_at: NOW + 15 * MINUTE }) });
const GONE_IN_TIME = makeStatus({ now: NOW + 15 * MINUTE + 3000 });
const AHEAD = NOW + 300 * MINUTE;

const runOut = async () => {
  const store = makeStore();
  await poll(store, OPEN);
  await poll(store, GONE_IN_TIME);
  return store;
};

describe('MatterBridgeStore', () => {
  describe('hasWindowExpired', () => {
    it('is false for a window gone a minute before its time', async () => {
      const store = makeStore();

      await poll(store, OPEN);
      await poll(store, makeStatus({ now: NOW + 14 * MINUTE }));

      expect(store.hasWindowExpired).toBe(false);
    });

    // A poll may land up to two seconds before the bridge closes a window that ran out.
    it.each([-1000, 3000])('is true for a window gone %s ms from its time with nobody added', async (gone) => {
      const store = makeStore();

      await poll(store, OPEN);
      await poll(store, makeStatus({ now: NOW + 15 * MINUTE + gone }));

      expect(store.hasWindowExpired).toBe(true);
    });

    it('is false when no window was seen', async () => {
      const store = makeStore();

      await poll(store, makeStatus());
      await poll(store, makeStatus({ now: NOW + MINUTE }));

      expect(store.hasWindowExpired).toBe(false);
    });

    it('goes by the clock of the controller, five hours off the browser', async () => {
      const store = makeStore();

      await poll(store, makeStatus({ now: AHEAD, pairing: makePairing({ closes_at: AHEAD + 15 * MINUTE }) }));
      await poll(store, makeStatus({ now: AHEAD + 15 * MINUTE + 3000 }));

      expect(store.hasWindowExpired).toBe(true);
    });

    it('is false when a fabric was added', async () => {
      const store = makeStore();

      await poll(store, OPEN);
      await poll(store, makeStatus({ now: NOW + 15 * MINUTE + 3000, fabrics: [makeFabric(1, 'Aqara')] }));

      expect(store.hasWindowExpired).toBe(false);
    });

    it('stays true when a quiet bridge comes back after the window ran out', async () => {
      vi.setSystemTime(NOW);
      const store = makeStore();
      await poll(store, OPEN);
      vi.mocked(getMatterBridgeStatus).mockRejectedValueOnce(new Error('502'));
      vi.setSystemTime(NOW + 15 * MINUTE + 1000);
      await store.fetch();

      await poll(store, makeStatus({ now: NOW + 16 * MINUTE }));

      expect(store.hasWindowExpired).toBe(true);
    });

    it('stays true over the polls after the window ran out', async () => {
      const store = await runOut();

      await poll(store, makeStatus({ now: NOW + 16 * MINUTE }));

      expect(store.hasWindowExpired).toBe(true);
    });

    it('is false once the next window opens after one ran out', async () => {
      const store = await runOut();

      await poll(store, makeStatus({ now: NOW + 17 * MINUTE, pairing: makePairing({ closes_at: NOW + 32 * MINUTE }) }));

      expect(store.hasWindowExpired).toBe(false);
    });

    it('is false when the fabric shows up a poll after the window ran out', async () => {
      const store = await runOut();

      await poll(store, makeStatus({ now: NOW + 15 * MINUTE + 8000, fabrics: [makeFabric(1, 'Aqara')] }));

      expect(store.hasWindowExpired).toBe(false);
    });
  });
});
