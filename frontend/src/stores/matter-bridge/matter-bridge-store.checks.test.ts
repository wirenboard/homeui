// @vitest-environment happy-dom
import { checkFabricLink } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import { held, refusedWith } from './fixtures';
import { makeStore } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

// Two checks on their way at once, each ended when the test says: fabric 3 first, or 5.
const checkBoth = (store: ReturnType<typeof makeStore>) => {
  const [three, five] = [held<void>(), held<void>()];
  vi.mocked(checkFabricLink).mockReturnValueOnce(three.promise).mockReturnValueOnce(five.promise);
  return { three: { call: three, done: store.checkLink(3) }, five: { call: five, done: store.checkLink(5) } };
};

describe('MatterBridgeStore', () => {
  describe('checkLink of two fabrics at once', () => {
    it.each([
      { first: 'three', second: 'five', refused: 3 },
      { first: 'five', second: 'three', refused: 5 },
    ] as const)('keeps both busy until each is answered, and the refusal of $refused after the other ends', async ({
      first, second, refused,
    }) => {
      const store = makeStore();
      const checks = checkBoth(store);
      expect(store.checking).toEqual([3, 5]);

      checks[first].call.refuse(refusedWith('no_app'));
      await checks[first].done;
      expect(store.checking).toEqual([refused === 3 ? 5 : 3]);

      checks[second].call.answer();
      await checks[second].done;
      expect(store.checking).toEqual([]);
      expect(store.refused).toEqual({ check: { [refused]: { code: 'no_app', error: 'refused with no_app' } } });
    });

    it('forgets the refusal of one fabric when it is checked again, and keeps that of the other', async () => {
      const store = makeStore();
      vi.mocked(checkFabricLink)
        .mockRejectedValueOnce(refusedWith('no_app'))
        .mockRejectedValueOnce(refusedWith('failed', 500));
      await store.checkLink(3);
      await store.checkLink(5);

      await store.checkLink(3);

      expect(store.refused).toEqual({ check: { 5: { code: 'failed', error: 'refused with failed' } } });
    });
  });
});
