import { fromConfig, toConfig } from './model';
import type { ControlMeta, Device, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const liveOf = (controls: Record<string, ControlMeta>): LiveControls => ({
  meta: (deviceId, controlId) => controls[`${deviceId}/${controlId}`] ?? null,
});

const device = (rows: Device['rows']): Device => ({ id: 'd', name: 'd', zoneId: '', adapterSettings: {}, rows });

describe('units of services', () => {
  it('writes the MQTT units of every service that has them, and none where /meta has none', () => {
    const live = liveOf({
      'msw/Temperature': { type: 'value', readonly: true, units: 'deg C' },
      'lamp/brightness': { type: 'range', max: 100, units: '%' },
      'lamp/color_temp': { type: 'range', min: 2700, max: 6500, units: 'K' },
      'lamp/on': { type: 'switch' },
    });

    const built = toConfig({
      raw: [],
      devices: [device([
        { did: 10, name: 'Т', type: 'temperature_sensor', bind: { temperature: 'msw/Temperature' } },
        {
          did: 11, name: 'Л', type: 'light',
          bind: { on_off: 'lamp/on', brightness: 'lamp/brightness', color_temperature: 'lamp/color_temp' },
        },
      ])],
    }, live, {});

    expect(built.config.devices.map((item) => item.services.map((service) => [service.role, service.unit])))
      .toEqual([
        [['temperature', 'deg C']],
        [['on_off', undefined], ['brightness', '%'], ['color_temperature', 'K']],
      ]);
  });

  it('keeps the saved unit of a service whose control is not published now', () => {
    const config = {
      schema_version: '0.4',
      zones: [],
      devices: [{
        did: 10, name: 'Т', type: 'temperature_sensor', module: 'm',
        services: [
          { sid: 1, role: 'temperature', unit: 'deg C', binding: { state: '/devices/msw/controls/Temperature' } },
        ],
      }],
    };
    const parsed = fromConfig(config);

    const built = toConfig({ devices: parsed.devices, raw: parsed.raw }, liveOf({}), parsed.orig);

    expect(built.config.devices[0].services[0].unit).toBe('deg C');
  });
});
