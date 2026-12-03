import { fromConfig, toConfig } from './model';
import type { ControlMeta, Device, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const liveOf = (controls: Record<string, ControlMeta>): LiveControls => ({
  meta: (deviceId, controlId) => controls[`${deviceId}/${controlId}`] ?? null,
});

const device = (rows: Device['rows']): Device => ({ id: 'd', name: 'd', zoneId: '', adapterSettings: {}, rows });

describe('units of properties', () => {
  it('writes the MQTT units of every property that has them, and none where /meta has none', () => {
    const live = liveOf({
      'msw/Temperature': { type: 'value', readonly: true, units: 'deg C' },
      'lamp/brightness': { type: 'range', max: 100, units: '%' },
      'lamp/color_temp': { type: 'range', min: 2700, max: 6500, units: 'K' },
      'lamp/on': { type: 'switch' },
    });

    const built = toConfig({
      raw: [],
      devices: [device([
        { pid: 1, name: 'Т', type: 'sensor.temperature', bind: { temperature: 'msw/Temperature' } },
        {
          pid: 2, name: 'Л', type: 'light',
          bind: { on_off: 'lamp/on', brightness: 'lamp/brightness', color_temperature: 'lamp/color_temp' },
        },
      ])],
    }, live, {});

    const units = built.config.devices[0].parts
      .map((part) => part.properties.map((property) => [property.role, property.unit]));
    expect(units)
      .toEqual([
        [['temperature', 'deg C']],
        [['on_off', undefined], ['brightness', '%'], ['color_temperature', 'K']],
      ]);
  });

  it('keeps the saved unit of a property whose control is not published now', () => {
    const config = {
      schema_version: '0.6',
      zones: [],
      devices: [{
        did: 'd10', name: 'Т',
        parts: [{
          pid: 1,
          type: 'sensor.temperature',
          properties: [{ role: 'temperature', unit: 'deg C', binding: { state: '/devices/msw/controls/Temperature' } }],
        }],
      }],
    };
    const parsed = fromConfig(config);

    const built = toConfig({ devices: parsed.devices, raw: parsed.raw }, liveOf({}), parsed.orig);

    expect(built.config.devices[0].parts[0].properties[0].unit).toBe('deg C');
  });
});
