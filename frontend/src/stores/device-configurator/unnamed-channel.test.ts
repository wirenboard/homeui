import ConfiguratorStore from './configurator-store';
import { toConfig, unnamedRows } from './model';
import type { Device, DeviceRow, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('@/utils/request', () => import('@/test/mocks/request'));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };

const row = (pid: number, name = ''): DeviceRow => ({ pid, type: 'light', name, bind: { on_off: `wb-gpio/A${pid}` } });

const lamp = (rows: DeviceRow[]): Device =>
  ({ id: 'd', name: 'Лампа', zoneId: '', rows });

const names = (device: Device) =>
  toConfig({ devices: [device], raw: [] }, live, {}).config.devices[0].parts.map((item) => item.name);

describe('unnamed channel', () => {
  it('writes no name for the only channel without its own name and keeps a name the user gave', () => {
    expect(names(lamp([row(1)]))).toEqual([undefined]);
    expect(names(lamp([row(1, 'Над столом')]))).toEqual(['Над столом']);
  });

  it('writes every name of several parts as it is, even the device name', () => {
    expect(names(lamp([row(1, 'Лампа'), row(2, 'Бра')]))).toEqual(['Лампа', 'Бра']);
    expect(names(lamp([row(1), row(2, 'Лампа')]))).toEqual([undefined, 'Лампа']);
    expect(names(lamp([{ pid: 1, type: 'light', name: 'Торшер', bind: {} }, row(2, 'Бра')]))).toEqual(['Бра']);
  });

  it('fills blank names of several parts on reading and on adding a part, and blocks a blank one', () => {
    const store = new ConfiguratorStore();
    const text = (rows: DeviceRow[]) => store.toJson(toConfig({ devices: [lamp(rows)], raw: [] }, live, {}).config);
    store.importConfig(text([row(1)]));
    expect(store.devices[0].rows.map((item) => item.name)).toEqual(['']);

    store.importConfig(text([row(1), row(2)]));
    expect(store.devices[0].rows.map((item) => item.name))
      .toEqual(['Лампа', 'Лампа configurator.types.light.short 2']);

    store.importConfig(text([row(1)]));
    const [device] = store.devices;
    store.addRows(device, [row(2)]);
    expect(device.rows.map((item) => item.name)).toEqual(['Лампа', 'Лампа configurator.types.light.short 2']);
    expect(unnamedRows(store.devices).size).toBe(0);

    store.updateRow(device.rows[1], { name: ' ' });
    expect([...unnamedRows(store.devices)]).toEqual([device.rows[1]]);
  });

  it('renames the part names made of the device name with it and keeps own ones', () => {
    const store = new ConfiguratorStore();
    store.importConfig(store.toJson(toConfig({ devices: [lamp([row(1), row(2), row(3, 'Бра')])], raw: [] }, live, {})
      .config));
    const [device] = store.devices;
    store.setName(device, 'Свет');
    expect(device.rows.map((item) => item.name))
      .toEqual(['Свет', 'Свет configurator.types.light.short 2', 'Бра']);
  });
});
