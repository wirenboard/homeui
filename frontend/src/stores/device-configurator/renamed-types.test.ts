import { fromConfig, toConfig } from './model';
import type { LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };

const part = (pid: number, type: string, role: string) => ({
  pid, type, name: `Часть ${pid}`, properties: [{ role, binding: { state: `/devices/d/controls/C${pid}` } }],
});

describe('Part types of a file saved before the rename', () => {
  it('reads the six old types as the new ones and writes the new ones back, '
    + 'leaving a device with an unknown type unrecognized', () => {
    const parsed = fromConfig({
      schema_version: '0.7',
      devices: [
        {
          did: 'd1', name: 'Щит', last_pid: 6,
          parts: [
            part(1, 'outlet', 'on_off'), part(2, 'cover', 'position'), part(3, 'sensor.leak', 'leak'),
            part(4, 'sensor.contact', 'contact'), part(5, 'sensor.illuminance', 'illuminance'),
            part(6, 'switch', 'on_off'),
          ],
        },
        { did: 'd2', name: 'Чужое', parts: [part(1, 'constructor', 'on_off')] },
      ],
    });

    expect(parsed.devices[0].rows.map((row) => row.type)).toEqual([
      'socket', 'openable.curtain', 'sensor.water_leak', 'sensor.open', 'sensor.illumination', 'switch.relay',
    ]);
    expect(parsed.raw).toHaveLength(1);

    const { config } = toConfig({ devices: parsed.devices, raw: parsed.raw }, live, parsed.orig);
    expect(config.devices[0].parts.map(({ type }) => type)).toEqual([
      'socket', 'openable.curtain', 'sensor.water_leak', 'sensor.open', 'sensor.illumination', 'switch.relay',
    ]);
  });
});
