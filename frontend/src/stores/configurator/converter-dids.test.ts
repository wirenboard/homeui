import ConfiguratorStore from './configurator-store';
import { toConfig } from './model';
import type { ConfigDevice, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };
const relay = (key: string) => ({ type: 'switch', name: key, bind: { on_off: key } });
const answer = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('channel did given out by the converter', () => {
  it('builds new channels without did, after the saved ones, and lists them as added', () => {
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.2',
      devices: [{ did: 12, name: 'A', type: 'switch', module: 'Щит', services: [] }],
    }));
    const device = store.addDevice('Свет', [relay('r/K1'), relay('r/K2')]);

    const built = toConfig({ devices: store.devices, raw: store.raw }, live, store.orig);

    expect(built.config.devices.map((item) => item.did)).toEqual([12, undefined, undefined]);
    expect(built.config.devices[1]).not.toHaveProperty('did');
    expect(built.added).toEqual(device.rows);
  });

  it('takes the did of new channels from the saved config the converter returns', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (init?.method === 'POST') {
        const sent = JSON.parse(init.body);
        return answer({
          ok: true,
          config: {
            ...sent,
            devices: sent.devices.map((item: ConfigDevice, index: number) => ({ did: 40 + index, ...item })),
          },
        });
      }
      return answer(url.endsWith('/status') ? { has_config: false } : null);
    }));
    const store = new ConfiguratorStore();
    const device = store.addDevice('Свет', [relay('r/K1'), relay('r/K2')]);

    await store.save(live, async () => true);

    expect(device.rows.map((row) => row.did)).toEqual([40, 41]);
    expect(store.selected).toBe(device);
    expect(store.isDirty).toBe(false);
  });

  it('blocks saving a device without a name whose first channel is not saved yet', async () => {
    const store = new ConfiguratorStore();
    const device = store.addDevice('Свет', [relay('r/K1')]);

    store.setName(device, ' ');

    expect(Array.from(store.nameless)).toEqual([device.id]);
    expect(store.nameConflicts.size).toBe(0);
    await expect(store.save(live, async () => true)).rejects.toThrow('A device has no name');
  });
});
