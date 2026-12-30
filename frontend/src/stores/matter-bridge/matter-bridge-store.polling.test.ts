// @vitest-environment happy-dom
import { getMatterBridgeStatus } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import { deferred, makeStatus } from './fixtures';
import { POLL_INTERVAL_MS, STARTING_MS } from './matter-bridge-store';
import { makeStore, poll, setVisibility } from './test-helpers';
import type { MatterBridgeStatus } from './types';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

describe('MatterBridgeStore', () => {
  describe('fetch', () => {
    it('is loading before the first answer', () => {
      const store = makeStore();

      expect(store).toMatchObject({ isLoading: true, isUnreachable: false, status: null });
    });

    it('is starting for two minutes of silence, then unreachable', async () => {
      vi.useFakeTimers();
      const store = makeStore();
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));

      await store.fetch();
      expect(store).toMatchObject({ isLoading: false, isUnreachable: true, isStarting: true });
      vi.advanceTimersByTime(STARTING_MS);
      await store.fetch();

      expect(store).toMatchObject({ isUnreachable: true, isStarting: false });
    });

    it('counts the two minutes anew after an answer', async () => {
      vi.useFakeTimers();
      const store = makeStore();
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      await store.fetch();
      vi.advanceTimersByTime(STARTING_MS);
      await store.fetch();
      expect(store.isStarting).toBe(false);

      await poll(store, makeStatus());
      expect(store).toMatchObject({ isUnreachable: false, silentFor: 0 });
      await store.fetch();

      expect(store.isStarting).toBe(true);
    });

    // The end of a pairing window is judged by the count of fabrics, which these answers do not have.
    it('keeps the bridge reachable and takes the next answer when neither has a list of fabrics', async () => {
      const store = makeStore();
      const later = makeStatus({ fabrics: null, version: '0.0.9' });
      await poll(store, makeStatus({ fabrics: null }));

      await poll(store, later);

      expect({ unreachable: store.isUnreachable, status: store.status }).toEqual({ unreachable: false, status: later });
    });

    it.each(['resolve', 'reject'])('keeps the newer state when the bridge comes to %s an older poll after it', async (
      reply,
    ) => {
      const store = makeStore();
      const older = deferred<MatterBridgeStatus>();
      const newer = makeStatus({ version: '0.0.9' });
      vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(older.promise).mockResolvedValueOnce(newer);
      const polling = store.fetch();
      await store.fetch();

      older[reply](makeStatus());
      await polling;

      expect({ unreachable: store.isUnreachable, status: store.status }).toEqual({ unreachable: false, status: newer });
    });
  });

  describe('startWatching', () => {
    it('asks at once and every five seconds while the tab is visible, not while hidden', async () => {
      vi.useFakeTimers();
      setVisibility('visible');
      const store = makeStore();

      store.startWatching();
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(3);
      setVisibility('hidden');
      vi.mocked(getMatterBridgeStatus).mockClear();
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);

      expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    });

    it('keeps one timer when started twice and none once stopped, even when the tab comes back', async () => {
      vi.useFakeTimers();
      setVisibility('visible');
      const store = makeStore();
      store.startWatching();
      store.startWatching();
      vi.mocked(getMatterBridgeStatus).mockClear();

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
      store.stopWatching();
      vi.mocked(getMatterBridgeStatus).mockClear();
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);
      setVisibility('visible');

      expect(getMatterBridgeStatus).not.toHaveBeenCalled();
    });

    it('shows nothing of the last visit when the page is opened again, until the bridge answers', async () => {
      setVisibility('visible');
      const store = makeStore();
      vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(makeStatus({ version: '0.0.9' }));
      store.startWatching();
      await vi.waitFor(() => expect(store.status).not.toBeNull());
      store.stopWatching();
      vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(deferred<MatterBridgeStatus>().promise);

      store.startWatching();

      expect(store).toMatchObject({ isLoading: true, isUnreachable: false, status: null });
    });

    it('counts the two minutes of a silent bridge from this visit, not from the last one', async () => {
      vi.useFakeTimers();
      setVisibility('visible');
      const store = makeStore();
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      store.startWatching();
      await vi.advanceTimersByTimeAsync(STARTING_MS);
      expect(store.isStarting).toBe(false);
      store.stopWatching();

      store.startWatching();
      await vi.advanceTimersByTimeAsync(0);

      expect(store).toMatchObject({ isUnreachable: true, isStarting: true });
    });
  });
});
