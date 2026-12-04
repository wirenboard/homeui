// @vitest-environment happy-dom
import { getMatterBridgeStatus, openMatterWindow } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makePairing, makeStatus,
} from './fixtures';
import { makeStore, poll, setVisibility } from './test-helpers';
import type { MatterBridgeStatus } from './types';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

describe('MatterBridgeStore', () => {
  describe('when the page is left', () => {
    it('drops the code on leaving and takes none from an answer that comes after', async () => {
      const store = makeStore();
      await poll(store, makeStatus({ pairing: makePairing() }));
      const late = held<MatterBridgeStatus>();
      vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(late.promise);
      const polling = store.fetch();

      store.stopWatching();
      expect(store.status).toEqual(makeStatus());
      // Told apart by its version too: an answer let through would show more than its code.
      late.answer(makeStatus({ pairing: makePairing(), version: '0.0.9' }));
      await polling;

      expect(store.status).toEqual(makeStatus());
    });

    it('drops the code brought by a request that ended after leaving', async () => {
      const store = makeStore();
      const opening = held<void>();
      vi.mocked(openMatterWindow).mockReturnValueOnce(opening.promise);
      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({ pairing: makePairing() }));
      const done = store.openWindow();

      store.stopWatching();
      opening.answer();
      await done;
      expect(store.status.pairing).toBeNull();

      store.startWatching();
      await vi.waitFor(() => expect(store.status.pairing).toEqual(makePairing()));
    });
  });

  describe('when the bridge goes quiet', () => {
    it('keeps the code until its time by the clock of the controller, then drops only it', async () => {
      const ahead = NOW + 300 * MINUTE;
      const open = makeStatus({ now: ahead, pairing: makePairing({ closes_at: ahead + 15 * MINUTE }) });
      vi.setSystemTime(NOW);
      const store = makeStore();
      await poll(store, open);
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));

      vi.setSystemTime(NOW + MINUTE);
      await store.fetch();
      expect({ unreachable: store.isUnreachable, pairing: store.status.pairing })
        .toEqual({ unreachable: true, pairing: open.pairing });
      vi.setSystemTime(NOW + 15 * MINUTE + 1000);
      await store.fetch();

      expect(store.status).toEqual({ ...open, pairing: null });
    });

    it('drops an expired code as soon as the tab comes back', async () => {
      vi.setSystemTime(NOW);
      setVisibility('visible');
      const store = makeStore();
      vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(makeStatus({ pairing: makePairing() }));
      store.startWatching();
      await vi.waitFor(() => expect(store.isLoading).toBe(false));

      vi.setSystemTime(NOW + 16 * MINUTE);
      const unanswered = held<MatterBridgeStatus>();
      vi.mocked(getMatterBridgeStatus).mockClear();
      vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(unanswered.promise);
      setVisibility('visible');

      expect(store.status.pairing).toBeNull();
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
    });
  });
});
