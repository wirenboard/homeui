// @vitest-environment happy-dom
import { getMatterBridgeStatus } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  MINUTE, NOW, held, makeStatus,
} from './fixtures';
import { POLL_INTERVAL_MS, STARTING_MS } from './matter-bridge-store';
import { makeStore, setVisibility } from './test-helpers';
import type { MatterBridgeStatus } from './types';

// The store reading /status: the first answer, a bridge that went quiet, the polling and the order of answers.
vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

describe('MatterBridgeStore, the first answer and a bridge that does not answer', () => {
  // Told apart by its version from makeStatus(), the answer of every other poll.
  const ANSWER = makeStatus({ version: '0.0.9' });

  it.each([
    ['answer, which it keeps', () => Promise.resolve(ANSWER), ANSWER],
    ['refusal, knowing no state', () => Promise.reject(new Error('502')), null],
  ])('is loading, not "unreachable", until the first %s', async (_first, reply, status) => {
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockImplementationOnce(reply);
    expect({ loading: store.isLoading, unreachable: store.isUnreachable, status: store.status })
      .toEqual({ loading: true, unreachable: false, status: null });

    await store.fetch();

    expect({ loading: store.isLoading, status: store.status }).toEqual({ loading: false, status });
  });

  it('keeps the last state when the bridge stops answering', async () => {
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(ANSWER).mockRejectedValueOnce(new Error('502'));

    await store.fetch();
    await store.fetch();

    expect({ unreachable: store.isUnreachable, status: store.status }).toEqual({ unreachable: true, status: ANSWER });
  });

  it('calls a bridge quiet under two minutes starting, not after', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));

    await store.fetch();
    expect({ unreachable: store.isUnreachable, starting: store.isStarting })
      .toEqual({ unreachable: true, starting: true });

    vi.advanceTimersByTime(STARTING_MS);
    await store.fetch();
    expect({ unreachable: store.isUnreachable, starting: store.isStarting })
      .toEqual({ unreachable: true, starting: false });
  });

  it('forgets the silence at the next answer and counts anew', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockRejectedValueOnce(new Error('502')).mockResolvedValueOnce(makeStatus());
    await store.fetch();
    vi.advanceTimersByTime(STARTING_MS);

    await store.fetch();
    expect({ unreachable: store.isUnreachable, silentFor: store.silentFor })
      .toEqual({ unreachable: false, silentFor: 0 });

    vi.mocked(getMatterBridgeStatus).mockRejectedValueOnce(new Error('502'));
    await store.fetch();
    expect(store.isStarting).toBe(true);
  });
});

describe('MatterBridgeStore, polling while the page is open', () => {
  it('asks at once and then every five seconds', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    const store = makeStore();

    store.startWatching();
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 2);
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(3);
  });

  it('does not ask while the tab is hidden', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    store.startWatching();
    setVisibility('hidden');
    vi.mocked(getMatterBridgeStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
  });

  it('leaves one timer, not two, when started twice under StrictMode', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    const store = makeStore();
    store.startWatching();
    store.startWatching();
    vi.mocked(getMatterBridgeStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
  });

  it('asks nothing once stopped, by timer or when the tab returns', async () => {
    vi.useFakeTimers();
    setVisibility('visible');
    const store = makeStore();
    store.startWatching();
    store.stopWatching();
    vi.mocked(getMatterBridgeStatus).mockClear();

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3);
    setVisibility('visible');

    expect(getMatterBridgeStatus).not.toHaveBeenCalled();
  });
});

describe('MatterBridgeStore, answers that come back out of order', () => {
  it('keeps the newer state when an older poll is answered after it', async () => {
    const store = makeStore();
    const older = held<MatterBridgeStatus>();
    const newer = makeStatus({ version: '0.0.9' });
    vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(older.promise).mockResolvedValueOnce(newer);
    const polling = store.fetch();
    await store.fetch();

    older.answer(makeStatus());
    await polling;

    expect(store.status).toEqual(newer);
  });

  it('stays reachable when an older poll is refused after a newer answer', async () => {
    const store = makeStore();
    const older = held<MatterBridgeStatus>();
    const newer = makeStatus({ version: '0.0.9' });
    vi.mocked(getMatterBridgeStatus).mockReturnValueOnce(older.promise).mockResolvedValueOnce(newer);
    const polling = store.fetch();
    await store.fetch();

    older.refuse();
    await polling;

    expect({ unreachable: store.isUnreachable, status: store.status }).toEqual({ unreachable: false, status: newer });
  });
});

it('measures how far the controller clock is ahead of the browser', async () => {
  vi.setSystemTime(NOW);
  const store = makeStore();
  vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(makeStatus({ now: NOW + 300 * MINUTE }));

  await store.fetch();

  expect(store.clockOffset).toBe(300 * MINUTE);
});
