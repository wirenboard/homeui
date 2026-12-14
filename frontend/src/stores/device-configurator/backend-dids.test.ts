import { respond, stubBackend } from '@/test/configurator-backend';
import ConfiguratorStore from './configurator-store';
import { fromConfig, toConfig } from './model';
import type { LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('@/utils/request', () => import('@/test/mocks/request'));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };
const relay = (key: string) => ({ type: 'switch.relay', name: key, bind: { on_off: key } });
const noConfig = respond({ has_config: false });

afterEach(() => {
  vi.resetAllMocks();
});

describe('did and pid given out by the backend', () => {
  it('builds a new device and new parts without numbers and lists them as written in config order', () => {
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.7',
      devices: [{
        did: 'd12', name: 'Щит',
        parts: [{
          pid: 2, type: 'switch.relay', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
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
          pid: 2, type: 'switch.relay', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
        }],
      }],
    });

    expect(parsed.devices[0].lastPid).toBe(7);
    const { config } = toConfig({ devices: parsed.devices, raw: parsed.raw }, live, parsed.orig);
    expect(config.devices[0].last_pid).toBe(7);
  });
});

const backend = () => stubBackend({
  status: [noConfig], ids: { didOf: (index) => `d${40 + index}`, firstPid: 10, hasLastPid: true },
});

const savedPart = (pid: number) => ({
  pid, type: 'switch.relay', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K0' } }],
});

describe('save response applied to the page', () => {
  it('gives pids to the written rows only, skipping a draft row and an unreadable entry', async () => {
    backend();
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
    store.addRows(saved, [relay('r/K3'), { type: 'switch.relay', name: '', bind: {} }]);
    const device = store.addDevice('Свет', [relay('r/K1')]);

    await store.save(live, async () => true);

    expect(saved.rows.map((row) => row.pid)).toEqual([2, 11, undefined]);
    expect(device.did).toBe('d41');
    expect(device.rows.map((row) => row.pid)).toEqual([10]);
    expect(device.lastPid).toBe(1);
    expect(store.selected).toBe(device);
    expect(store.raw).toMatchObject([{ did: 'd30', name: 'Чужое', parts: [] }]);
    expect(store.isDirty).toBe(true);
  });

  it('blocks saving a nameless device that is not saved yet but saves one already on the controller', async () => {
    backend();
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.7',
      devices: [{
        did: 'd12', name: 'Щит',
        parts: [savedPart(1)],
      }],
    }));
    const [saved] = store.devices;
    const device = store.addDevice('Свет', [relay('r/K1')]);

    store.setName(saved, '');
    store.setName(device, ' ');

    expect(Array.from(store.nameless)).toEqual([device.id]);
    expect(store.nameConflicts.size).toBe(0);
    await expect(store.save(live, async () => true)).rejects.toThrow('A device has no name');

    store.setName(device, 'Свет');
    await expect(store.save(live, async () => true)).resolves.not.toThrow();
  });

  it('blocks saving a saved device whose parts are all drafts, but not a new one, and saves once a part is complete',
    async () => {
      backend();
      const store = new ConfiguratorStore();
      store.importConfig(JSON.stringify({
        schema_version: '0.7',
        devices: [{ did: 'd12', name: 'Щит', parts: [savedPart(1)] }],
      }));
      const [saved] = store.devices;
      store.addDevice('Свет', [{ type: 'switch.relay', name: 'Свет', bind: {} }]);

      store.bindRole(saved.rows[0], 'on_off', null);

      expect(Array.from(store.emptied)).toEqual([saved.id]);
      await expect(store.save(live, async () => true)).rejects.toThrow('A saved device has no complete part');

      store.bindRole(saved.rows[0], 'on_off', 'r/K0');
      expect(store.emptied.size).toBe(0);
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
