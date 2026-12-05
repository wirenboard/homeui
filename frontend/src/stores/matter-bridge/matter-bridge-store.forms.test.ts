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

/** The state with the lamp in the form chosen, or with no `matter` while its endpoint is built again. */
const stateWith = (chosen: MatterBridgeChosenForm | null, isBuilding = false) => makeStatus({
  parts: {
    configured: 1,
    exposed: isBuilding ? 0 : 1,
    skipped: 0,
    config_error: null,
    list: [{ ...LAMP, matter: isBuilding ? null : { ...LAMP.matter, chosen } }],
  },
});

describe('MatterBridgeStore.setForm', () => {
  it('names the part by its did and pid, and is busy until the state shows it built in the form chosen', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus)
      .mockResolvedValueOnce(stateWith(null))
      .mockResolvedValueOnce(stateWith(null, true))
      .mockResolvedValue(stateWith({ variant: 'light', fits: true }));

    const done = store.setForm(LAMP, 'light');
    await vi.advanceTimersByTimeAsync(0);
    expect([...store.formingKeys]).toEqual([LAMP.key]);
    // The old form, then the part with no `matter` while it is built: neither is the answer.
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);
    expect([...store.formingKeys]).toEqual([LAMP.key]);
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);

    expect(await done).toBe(true);
    expect(setMatterBridgeForm).toHaveBeenCalledWith({ did: didOf(10), pid: 2, variant: 'light' });
    expect([...store.formingKeys]).toEqual([]);
    expect(store.failedFormKey).toBeNull();
  });

  it('gives the form back to the bridge with null, and does not take a part being built for none chosen', async () => {
    vi.useFakeTimers();
    const store = makeStore();
    vi.mocked(getMatterBridgeStatus)
      .mockResolvedValueOnce(stateWith(null, true))
      .mockResolvedValue(stateWith(null));

    const done = store.setForm(LAMP, null);
    await vi.advanceTimersByTimeAsync(FORM_RECHECK_MS);

    expect(await done).toBe(true);
    expect(setMatterBridgeForm).toHaveBeenCalledWith({ did: didOf(10), pid: 2, variant: null });
    // Built, then shown, then read once more as after every request.
    expect(getMatterBridgeStatus).toHaveBeenCalledTimes(3);
  });

  it('forgets a refusal when the page is opened again', async () => {
    const store = makeStore();
    vi.mocked(setMatterBridgeForm).mockRejectedValueOnce(new Error('409'));
    await store.setForm(LAMP, 'light');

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
