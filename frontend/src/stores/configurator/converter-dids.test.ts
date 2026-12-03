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

describe('did and pid given out by the converter', () => {
  it('builds a new device and new parts without numbers and lists them as written in config order', () => {
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.5',
      devices: [{
        did: 12, name: 'Щит',
        parts: [{
          pid: 2, type: 'switch', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
        }],
      }],
    }));
    const [saved] = store.devices;
    store.addRows(saved, [relay('r/K3')]);
    const device = store.addDevice('Свет', [relay('r/K1'), relay('r/K2')]);

    const built = toConfig({ devices: store.devices, raw: store.raw }, live, store.orig);

    expect(built.config.devices.map((item) => [item.did, item.parts.map((part) => part.pid)]))
      .toEqual([[12, [2, undefined]], [undefined, [undefined, undefined]]]);
    expect(built.config.devices[1]).not.toHaveProperty('did');
    expect(built.config.devices[0].parts[1]).not.toHaveProperty('pid');
    expect(built.written).toEqual([{ device: saved, rows: saved.rows }, { device, rows: device.rows }]);
  });

  it('takes the did and pids from the saved config the converter returns', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (init?.method === 'POST') {
        const sent = JSON.parse(init.body);
        return answer({
          ok: true,
          config: {
            ...sent,
            devices: sent.devices.map((item: ConfigDevice, index: number) => ({
              did: 40 + index,
              ...item,
              parts: item.parts.map((part, partIndex) => ({ pid: partIndex + 1, ...part })),
            })),
          },
        });
      }
      return answer(url.endsWith('/status') ? { has_config: false } : null);
    }));
    const store = new ConfiguratorStore();
    const device = store.addDevice('Свет', [relay('r/K1'), relay('r/K2')]);

    await store.save(live, async () => true);

    expect(device.did).toBe(40);
    expect(device.rows.map((row) => row.pid)).toEqual([1, 2]);
    expect(store.selected).toBe(device);
    expect(store.isDirty).toBe(false);
  });

  it('blocks saving a device without a name that is not saved yet', async () => {
    const store = new ConfiguratorStore();
    const device = store.addDevice('Свет', [relay('r/K1')]);

    store.setName(device, ' ');

    expect(Array.from(store.nameless)).toEqual([device.id]);
    expect(store.nameConflicts.size).toBe(0);
    await expect(store.save(live, async () => true)).rejects.toThrow('A device has no name');
  });
});
