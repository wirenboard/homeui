import ConfiguratorStore from './configurator-store';
import { toConfig } from './model';
import type { Device, DeviceRow, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };

const row = (pid: number, name = ''): DeviceRow => ({ pid, type: 'light', name, bind: { on_off: `wb-gpio/A${pid}` } });

const lamp = (rows: DeviceRow[]): Device =>
  ({ id: 'd', name: 'Лампа', zoneId: '', adapterSettings: {}, rows });

const names = (device: Device) =>
  toConfig({ devices: [device], raw: [] }, live, {}).config.devices[0].parts.map((item) => item.name);

describe('unnamed channel', () => {
  it('writes no name for the only channel without its own name and keeps a name the user gave', () => {
    expect(names(lamp([row(1)]))).toEqual([undefined]);
    expect(names(lamp([row(1, 'Над столом')]))).toEqual(['Над столом']);
  });

  it('writes no part name without an own one or with the name of the device, however many parts', () => {
    expect(names(lamp([row(1), row(2)]))).toEqual([undefined, undefined]);
    expect(names(lamp([row(1, 'Лампа'), row(2, 'Бра')]))).toEqual([undefined, 'Бра']);
  });

  it('saves the part without a name key and reads it back as a part named like its device', () => {
    const store = new ConfiguratorStore();
    const text = store.toJson(toConfig({ devices: [lamp([row(1)])], raw: [] }, live, {}).config);
    expect(JSON.parse(text).devices[0].name).toBe('Лампа');
    expect(JSON.parse(text).devices[0].parts[0]).not.toHaveProperty('name');

    store.importConfig(text);
    expect(store.devices.map((device) => [device.name, device.rows[0].name])).toEqual([['Лампа', '']]);
  });

  it('keeps the name of a second part named exactly like its device and drops one equal to the inherited name', () => {
    expect(names(lamp([row(1), row(2, 'Лампа')]))).toEqual([undefined, 'Лампа']);
    expect(names(lamp([row(1), row(2, 'Лампа configurator.types.light.short 2')]))).toEqual([undefined, undefined]);
  });
});
