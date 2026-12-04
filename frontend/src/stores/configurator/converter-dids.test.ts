import ConfiguratorStore from './configurator-store';
import { fromConfig, toConfig } from './model';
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
      schema_version: '0.7',
      devices: [{
        did: 'd12', name: 'Щит',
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
      .toEqual([['d12', [2, undefined]], [undefined, [undefined, undefined]]]);
    expect(built.config.devices[1]).not.toHaveProperty('did');
    expect(built.config.devices[0].parts[1]).not.toHaveProperty('pid');
    expect(built.written).toEqual([{ device: saved, rows: saved.rows }, { device, rows: device.rows }]);
  });

  it('reads last_pid of a device and writes it back unchanged', () => {
    const parsed = fromConfig({
      schema_version: '0.7',
      devices: [{
        did: 'd12', name: 'Щит', last_pid: 7,
        parts: [{
          pid: 2, type: 'switch', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
        }],
      }],
    });

    expect(parsed.devices[0].lastPid).toBe(7);
    const { config } = toConfig({ devices: parsed.devices, raw: parsed.raw }, live, parsed.orig);
    expect(config.devices[0].last_pid).toBe(7);
    expect(Object.keys(config.devices[0]).slice(-2)).toEqual(['last_pid', 'parts']);
  });

  it('takes the did and pids from the saved config the converter returns', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (init?.method === 'POST') {
        const sent = JSON.parse(init.body).config;
        return answer({
          ok: true,
          config: {
            ...sent,
            devices: sent.devices.map((item: ConfigDevice, index: number) => ({
              did: `d${40 + index}`,
              ...item,
              last_pid: item.parts.length,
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

    expect(device.did).toBe('d40');
    expect(device.lastPid).toBe(2);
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

const converter = () => vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
  if (init?.method === 'POST') {
    const sent = JSON.parse(init.body).config;
    return answer({
      ok: true,
      config: {
        ...sent,
        devices: sent.devices.map((item: ConfigDevice, index: number) => ({
          ...item,
          did: item.did ?? `d${40 + index}`,
          parts: item.parts.map((part, partIndex) => ({ ...part, pid: part.pid ?? 10 + partIndex })),
        })),
      },
    });
  }
  return answer(url.endsWith('/status') ? { has_config: false } : null);
}));

const savedPart = (pid: number) => ({
  pid, type: 'switch', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
});

describe('save response applied to the page', () => {
  it('gives pids to the written rows only, skipping a draft row and an unreadable entry', async () => {
    converter();
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.7',
      devices: [
        {
          did: 'd12', name: 'Щит',
          parts: [savedPart(2)],
        },
        { did: 'd30', name: 'Чужое', parts: [] },
      ],
    }));
    const [saved] = store.devices;
    store.addRows(saved, [relay('r/K3'), { type: 'switch', name: '', bind: {} }]);
    const device = store.addDevice('Свет', [relay('r/K1')]);

    await store.save(live, async () => true);

    expect(saved.rows.map((row) => row.pid)).toEqual([2, 11, undefined]);
    expect(device.did).toBe('d41');
    expect(device.rows.map((row) => row.pid)).toEqual([10]);
    expect(store.raw).toEqual([{ did: 'd30', name: 'Чужое', parts: [] }]);
    expect(store.isDirty).toBe(false);
  });

  it('saves a device already on the controller after its name is cleared', async () => {
    converter();
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.7',
      devices: [{
        did: 'd12', name: 'Щит',
        parts: [savedPart(1)],
      }],
    }));
    const [device] = store.devices;

    store.setName(device, '');

    expect(store.nameless.size).toBe(0);
    await expect(store.save(live, async () => true)).resolves.not.toThrow();
  });
});

describe('devices without did in the file', () => {
  it('reads them under distinct ids and writes them back without did, keeping the pids', () => {
    const parsed = fromConfig({
      schema_version: '0.7',
      devices: [{ name: 'Первое', parts: [savedPart(1)] }, { name: 'Второе', parts: [savedPart(2)] }],
    });

    expect(parsed.devices.map((device) => device.id)).toEqual(['file:0', 'file:1']);
    expect(parsed.devices[0]).not.toHaveProperty('did');

    const { config } = toConfig({ devices: parsed.devices, raw: parsed.raw }, live, parsed.orig);

    expect(config.devices.map((device) => [device.did, device.parts.map(({ pid }) => pid)]))
      .toEqual([[undefined, [1]], [undefined, [2]]]);
    expect(config.devices[0]).not.toHaveProperty('did');
  });
});
