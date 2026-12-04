// @vitest-environment happy-dom
import { getMatterStatus, setMatterExport } from './api';
import MatterStore from './matter-store';
import type { MatterStatus } from './types';

vi.mock('./api', () => ({
  getMatterStatus: vi.fn(),
  setMatterExport: vi.fn(),
}));

const KITCHEN = 'c57426fe-261203144000-4d914145-f5d9-4ad9-b366-000000000010';
const HALL = 'c57426fe-261203144000-4d914145-f5d9-4ad9-b366-000000000011';

const STATUS: MatterStatus = {
  version: '0.0.5',
  paired: false,
  fabrics: [],
  pairing: null,
  parts: {
    configured: 0, exposed: 0, skipped: 0, config_error: null, list: [],
  },
};

/** A request of the switch that waits until the test lets it answer. */
const held = () => {
  let answer: () => void = () => {};
  let refuse: () => void = () => {};
  const promise = new Promise<void>((resolve, reject) => {
    answer = resolve;
    refuse = () => reject(new Error('500'));
  });
  return { promise, answer, refuse };
};

describe('MatterStore, the switch "give to Matter" of a device', () => {
  let store: MatterStore;

  beforeEach(() => {
    vi.mocked(getMatterStatus).mockReset();
    vi.mocked(getMatterStatus).mockResolvedValue(STATUS);
    vi.mocked(setMatterExport).mockReset();
    vi.mocked(setMatterExport).mockResolvedValue(undefined);
    store = new MatterStore();
  });

  afterEach(() => {
    store.stopWatching();
  });

  it('sends the device and its value, then reads what the bridge holds', async () => {
    const ok = await store.setExport(KITCHEN, false);

    expect(ok).toBe(true);
    expect(setMatterExport).toHaveBeenCalledWith(KITCHEN, false);
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
    expect(store.exportingDids.size).toBe(0);
    expect(store.failedExportDid).toBeNull();
  });

  it('keeps two devices busy at once, each until its own request is answered', async () => {
    const kitchen = held();
    const hall = held();
    vi.mocked(setMatterExport).mockImplementation((did) => (did === KITCHEN ? kitchen.promise : hall.promise));

    const first = store.setExport(KITCHEN, false);
    const second = store.setExport(HALL, true);
    expect([...store.exportingDids]).toEqual([KITCHEN, HALL]);

    kitchen.answer();
    await first;
    expect([...store.exportingDids]).toEqual([HALL]);

    hall.answer();
    await second;
    expect(store.exportingDids.size).toBe(0);
  });

  it('names the device whose switch was refused, and reads the state anyway', async () => {
    vi.mocked(setMatterExport).mockRejectedValue(new Error('503'));

    const ok = await store.setExport(KITCHEN, false);

    expect(ok).toBe(false);
    expect(store.failedExportDid).toBe(KITCHEN);
    expect(store.exportingDids.size).toBe(0);
    expect(getMatterStatus).toHaveBeenCalledTimes(1);
  });

  it('forgets the failure when the next switch starts, and when the page is opened anew', async () => {
    vi.mocked(setMatterExport).mockRejectedValueOnce(new Error('500'));
    await store.setExport(KITCHEN, false);
    expect(store.failedExportDid).toBe(KITCHEN);

    await store.setExport(HALL, false);
    expect(store.failedExportDid).toBeNull();

    vi.mocked(setMatterExport).mockRejectedValueOnce(new Error('500'));
    await store.setExport(KITCHEN, false);
    store.startWatching();
    expect(store.failedExportDid).toBeNull();
  });

  it('says the failure of the one that failed when two are thrown at once', async () => {
    const kitchen = held();
    const hall = held();
    vi.mocked(setMatterExport).mockImplementation((did) => (did === KITCHEN ? kitchen.promise : hall.promise));

    const first = store.setExport(KITCHEN, false);
    const second = store.setExport(HALL, true);
    kitchen.refuse();
    hall.answer();
    await Promise.all([first, second]);

    expect(store.failedExportDid).toBe(KITCHEN);
  });
});
