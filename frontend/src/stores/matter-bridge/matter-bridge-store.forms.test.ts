// @vitest-environment happy-dom
import { didOf, makePart } from '@/pages/integrations/matter-bridge/fixtures';
import { getMatterBridgeStatus, setMatterBridgeForm } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import { makeStatus } from './fixtures';
import { FORM_RECHECK_MS, FORM_RECHECKS } from './matter-bridge-store';
import { makeStore } from './test-helpers';
import type { MatterBridgeChosenForm } from './types';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

const LAMP = makePart(10, 2);

/** The state with the lamp given in the form chosen, or not given with a form kept, say, after a failed build. */
const stateWith = (
  chosen: MatterBridgeChosenForm | null,
  notGivenWith: string | null | undefined = undefined,
) => makeStatus({
  parts: {
    configured: 1,
    exposed: notGivenWith === undefined ? 1 : 0,
    skipped: 0,
    config_error: null,
    list: [notGivenWith === undefined
      ? { ...LAMP, matter: { ...LAMP.matter, chosen }, chosen_variant: chosen?.variant ?? null }
      : { ...LAMP, exposed: false, matter: null, chosen_variant: notGivenWith }],
  },
});

describe('MatterBridgeStore.setForm', () => {
  it('names the part by its did and pid, and is busy until the state shows it built in the form chosen', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus)
      .mockResolvedValueOnce(stateWith(null))
      .mockResolvedValueOnce(stateWith(null))
      .mockResolvedValue(stateWith({ variant: 'light', fits: true }));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(0);
    expect([...store.formingKeys]).toEqual([LAMP.key]);
    // The old form twice: the bridge has kept the choice and not built it yet.
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);
    expect([...store.formingKeys]).toEqual([LAMP.key]);
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);

    expect(await done).toBe(true);
    expect(setMatterBridgeForm).toHaveBeenCalledWith({ did: didOf(10), pid: 2, variant: 'light' });
    expect([...store.formingKeys]).toEqual([]);
    expect(store.failedFormKey).toBeNull();
  });

  it('gives back the form of a part not given, and waits until the bridge keeps none', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus)
      .mockResolvedValueOnce(stateWith(null, 'light'))
      .mockResolvedValue(stateWith(null, null));

    const done = store.setForm(LAMP, null);
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);

    expect(await done).toBe(true);
    expect(setMatterBridgeForm).toHaveBeenCalledWith({ did: didOf(10), pid: 2, variant: null });
    // Still kept, then gone, then read once more as after every request.
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(3);
  });

  it('forgets a refusal when the page is opened again', async () => {
    const store = makeStore();
    vi.mocked(setMatterBridgeForm).mockRejectedValueOnce(new Error('409'));
    await store.setForm(LAMP, 'light');
    expect(store.failedFormKey).toBe(LAMP.key);

    store.stopWatching();
    store.startWatching();

    expect(store.failedFormKey).toBeNull();
  });

  it('stops waiting after the last recheck and says it failed: the type on the page is still the old one', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith(null));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS * FORM_RECHECKS);

    expect(await done).toBe(false);
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(FORM_RECHECKS + 1);
    expect([[...store.formingKeys], store.failedFormKey]).toEqual([[], LAMP.key]);
  });

  it('takes the failure back when a bridge only slow shows the form at a later poll', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith(null));
    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS * FORM_RECHECKS);
    await done;
    expect(store.failedFormKey).toBe(LAMP.key);

    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith({ variant: 'light', fits: true }));
    await store.fetch();

    expect(store.failedFormKey).toBeNull();
  });

  it('shows no failure when the read right after the wait finds the form', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    const late = vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith(null));
    for (let read = 0; read < FORM_RECHECKS; read += 1) {
      late.mockResolvedValueOnce(stateWith(null));
    }
    late.mockResolvedValueOnce(stateWith({ variant: 'light', fits: true }));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS * FORM_RECHECKS);
    await done;

    expect(store.failedFormKey).toBeNull();
  });

  it('keeps two parts busy at once and frees each on its own', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    const other = makePart(11, 1);
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({
      parts: {
        configured: 2,
        exposed: 2,
        skipped: 0,
        config_error: null,
        list: [{ ...LAMP, matter: { ...LAMP.matter, chosen: { variant: 'light', fits: true } } }, other],
      },
    }));

    const first = store.setForm(LAMP, 'light');
    const second = store.setForm(other, 'light');
    await vi.advanceTimersByTimeAsync(0);
    await first;

    expect([...store.formingKeys]).toEqual([other.key]);
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS * FORM_RECHECKS);
    await second;
    expect([...store.formingKeys]).toEqual([]);
  });

  it('says nothing to a visit that came after the one the wait began on', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith(null));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(0);
    store.stopWatching();
    store.startWatching();
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS * FORM_RECHECKS);

    expect(await done).toBe(true);
    expect(store.failedFormKey).toBeNull();
  });

  it('stops the rechecks when the page is left, and says nothing to nobody', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith(null));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(0);
    store.stopWatching();
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);

    expect(await done).toBe(true);
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(2);
    expect(store.failedFormKey).toBeNull();
  });

  it('marks the part failed on a refusal, waits for nothing, and clears the mark at the next try', async () => {
    const store = makeStore();
    vi.mocked(setMatterBridgeForm).mockRejectedValueOnce(new Error('409'));

    expect(await store.setForm(LAMP, 'light')).toBe(false);

    expect([store.failedFormKey, [...store.formingKeys]]).toEqual([LAMP.key, []]);
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(stateWith({ variant: 'light', fits: true }));
    expect(await store.setForm(LAMP, 'light')).toBe(true);
    expect(store.failedFormKey).toBeNull();
  });
});
