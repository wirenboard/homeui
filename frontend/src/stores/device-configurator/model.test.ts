import { classify, primaryRole, requiredRoles } from './catalog';
import { exposureBeforeEdit, exposureBody, fromConfig, inheritedName, rowName, stable, toConfig } from './model';
import type { Config, ConfigPart, ControlMeta, Device, DeviceRow, LiveControls } from './types';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const liveOf = (controls: Record<string, ControlMeta>): LiveControls => ({
  meta: (deviceId, controlId) => controls[`${deviceId}/${controlId}`] ?? null,
});

const device = (fields: Partial<Device>): Device =>
  ({ id: 'd', name: 'd', zoneId: '', rows: [], ...fields });

const onOff = (pid: number, state: string, fields: Partial<ConfigPart> = {}): ConfigPart => ({
  pid, type: 'switch.relay', properties: [{ role: 'on_off', binding: { state } }], ...fields,
});

const relayConfig: Config = {
  schema_version: '0.7',
  zones: [{ id: '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93', name: 'Прихожая' }],
  devices: [{
    did: 'd10',
    name: 'Реле',
    zone: '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93',
    parts: [{
      pid: 1,
      type: 'switch.relay',
      properties: [{
        role: 'on_off',
        binding: {
          state: '/devices/wb-gpio/controls/A1_OUT',
          command: '/devices/wb-gpio/controls/A1_OUT/on',
          transform: { type: 'boolean' },
        },
      }],
    }],
  }],
};

describe('classify', () => {
  it('maps control meta to channel classes', () => {
    expect(classify({ type: 'switch' }).cls).toBe('bin_rw');
    expect(classify({ type: 'switch', readonly: true }).cls).toBe('bin_r');
    expect(classify({ type: 'value', units: 'deg C' }).cls).toBe('temp');
    expect(classify({ type: 'temperature' }).cls).toBe('temp');
    expect(classify({ type: 'range' }).cls).toBe('level');
    expect(classify({ type: 'range', max: 254 }).cls).toBe('level');
    expect(classify({ id: 'battery', type: 'value', readonly: true, units: '%' }))
      .toEqual({ cls: 'battery', why: 'battery' });
    expect(classify({ id: 'battery_temperature', type: 'value', readonly: true, units: 'deg C' }).cls).toBe('temp');
    expect(classify({ type: 'text', readonly: true, isEnum: true, enumKeys: ['single', 'double', 'long'] }))
      .toEqual({ cls: 'press' });
  });

  it('takes a pushbutton for a press whether it can be pressed or only read', () => {
    expect([classify({ type: 'pushbutton' }), classify({ type: 'pushbutton', readonly: true })])
      .toEqual([{ cls: 'press' }, { cls: 'press' }]);
  });

  it('turns any number without its own type into a numeric sensor or setting with units', () => {
    expect(classify({ id: 'occupancy_level', type: 'value', readonly: true })).toEqual({ cls: 'number', units: '' });
    expect(classify({ type: 'value', readonly: true, units: 'V' })).toEqual({ cls: 'number', units: 'V' });
    expect(classify({ id: 'Noise Level (dBA)', type: 'value', readonly: true }))
      .toEqual({ cls: 'number', units: 'dBA' });
    expect(classify({ id: 'LED Period (s)', type: 'range', max: 10 })).toEqual({ cls: 'setting', units: 's' });
    expect(classify({ id: 'noise_timeout', type: 'range', units: 's', max: 2000 }))
      .toEqual({ cls: 'setting', units: 's' });
    expect(classify({ type: 'value', units: 'V' })).toEqual({ cls: 'setting', units: 'V' });
    expect(classify({ type: 'voltage', readonly: true, valueType: 'number', units: 'V' }))
      .toEqual({ cls: 'number', units: 'V' });
  });

  it('keeps non-numeric legacy and unknown types out of numeric classes', () => {
    expect(classify({ type: 'wo-switch', valueType: 'boolean' })).toEqual({ cls: 'none', why: 'none' });
    expect(classify({ type: 'local_time', valueType: 'string' })).toEqual({ cls: 'none', why: 'none' });
    expect(classify({ type: 'something_new' })).toEqual({ cls: 'none', why: 'none' });
  });

  it('explains why a control has no type', () => {
    expect(classify({ id: 'available', type: 'switch', readonly: true })).toEqual({ cls: 'none', why: 'availability' });
    expect(classify({ id: 'linkquality', type: 'value', readonly: true })).toEqual({ cls: 'none', why: 'service' });
    expect(classify({ id: 'serial_number', type: 'value', readonly: true })).toEqual({ cls: 'none', why: 'service' });
    expect(classify({ id: 'Modbus Slave ID', type: 'value', readonly: true })).toEqual({ cls: 'none', why: 'service' });
    expect(classify({ type: 'switch', isEnum: true })).toEqual({ cls: 'none', why: 'enum' });
    expect(classify({ type: 'text', readonly: true, isEnum: true, enumKeys: ['Battery', 'Mains'] }))
      .toEqual({ cls: 'none', why: 'enum' });
    expect(classify({ type: 'text' })).toEqual({ cls: 'none', why: 'text' });
  });
});

describe('catalog roles', () => {
  it('picks the role the channel class fits', () => {
    expect(primaryRole('light', 'level')).toBe('brightness');
    expect(primaryRole('light', 'bin_rw')).toBe('on_off');
    expect(primaryRole('openable.curtain')).toBe('position');
  });

  it('requires brightness once a light has a color', () => {
    expect(requiredRoles('light', {})).toEqual(['on_off']);
    expect(requiredRoles('light', { color: 'x' })).toEqual(['on_off', 'brightness']);
  });
});

describe('inheritedName / rowName', () => {
  const row = (pid: number, type: string, name = ''): DeviceRow => ({ pid, type, name, bind: {} });

  it('names the first channel after the device and the rest by type, numbering a repeated type', () => {
    const outlets = device({ name: 'Розетки', rows: [row(1, 'socket'), row(2, 'socket'), row(3, 'light')] });
    const [first, second, third] = outlets.rows;
    expect(inheritedName(outlets, first)).toBe('Розетки');
    expect(inheritedName(outlets, second)).toBe('Розетки configurator.types.socket.short 2');
    expect(inheritedName(outlets, third)).toBe('Розетки configurator.types.light.short');
  });

  it('prefers the own name of a channel and falls back to the inherited one for a blank name', () => {
    const lamp = device({ name: 'Лампа', rows: [row(1, 'light', 'Над столом'), row(2, 'light', '  ')] });
    expect(rowName(lamp, lamp.rows[0])).toBe('Над столом');
    expect(rowName(lamp, lamp.rows[1])).toBe('Лампа configurator.types.light.short 2');
  });

});

describe('fromConfig / toConfig', () => {
  it('round-trips a device without changes', () => {
    const parsed = fromConfig(relayConfig);
    expect(parsed.devices).toHaveLength(1);
    expect(parsed.devices[0]).toMatchObject({
      id: 'did:d10', did: 'd10', name: 'Реле', zoneId: relayConfig.zones[0].id,
    });
    expect(parsed.devices[0].rows[0]).toMatchObject({
      pid: 1, name: '', bind: { on_off: 'wb-gpio/A1_OUT' },
    });

    const live = liveOf({ 'wb-gpio/A1_OUT': { type: 'switch' } });
    const built = toConfig(parsed, live, parsed.orig);
    expect(stable(built.config)).toBe(stable(relayConfig));
    expect(built.drafts).toEqual([]);
  });

  it('keeps unrecognized entries and the binding of a control that is offline', () => {
    const unknown = { did: 'd30', name: 'X', parts: [{ pid: 1, type: 'thermostat', properties: [] }] };
    const parsed = fromConfig({ ...relayConfig, devices: [...relayConfig.devices, unknown] });
    expect(parsed.raw).toEqual([unknown]);

    const built = toConfig(parsed, liveOf({}), parsed.orig);
    expect(built.config.devices[0].parts[0].properties[0].binding)
      .toEqual(relayConfig.devices[0].parts[0].properties[0].binding);
    expect(built.config.devices[1]).toEqual(unknown);
  });

  it('puts a whole device into raw for an unknown role or a foreign topic in any of its parts', () => {
    const badRole = {
      did: 'd11', name: 'A',
      parts: [
        onOff(1, '/devices/d/controls/a'),
        { pid: 2, type: 'switch.relay', properties: [{ role: 'rotate', binding: { state: '/devices/d/controls/c' } }] },
      ],
    };
    const badTopic = { did: 'd12', name: 'B', parts: [onOff(1, 'zigbee2mqtt/lamp/state')] };
    const parsed = fromConfig({ schema_version: '0.7', devices: [badRole, badTopic] as Config['devices'] });
    expect(parsed.devices).toEqual([]);
    expect(parsed.raw).toEqual([badRole, badTopic]);
  });

  it('puts a whole device into raw for a known role its part type lacks and writes it back as it was', () => {
    const outlet = {
      did: 'd13', name: 'Розетка',
      parts: [{
        pid: 1, type: 'socket', properties: [
          { role: 'on_off', binding: { state: '/devices/d/controls/K1' } },
          { role: 'power', binding: { state: '/devices/d/controls/P' } },
        ],
      }],
    };
    const parsed = fromConfig({ schema_version: '0.7', devices: [outlet] as Config['devices'] });

    expect(parsed.devices).toEqual([]);
    expect(toConfig(parsed, liveOf({}), parsed.orig).config.devices).toEqual([outlet]);
  });

  it('writes the roles in the order of the type definition and reads them back', () => {
    const live = liveOf({
      'mdm/K1': { type: 'switch' },
      'mdm/Channel 1': { type: 'range', max: 100 },
      'snzb/action': { type: 'text' },
      'snzb/battery': { type: 'value', units: '%' },
    });
    const built = toConfig({
      raw: [],
      devices: [device({
        rows: [
          { pid: 1, name: 'Свет', type: 'light', bind: { brightness: 'mdm/Channel 1', on_off: 'mdm/K1' } },
          { pid: 2, name: 'Кнопка', type: 'sensor.button', bind: { press: 'snzb/action', battery: 'snzb/battery' } },
        ],
      })],
    }, live, {});
    const [light, button] = built.config.devices[0].parts;
    expect(light.properties.map((property) => property.role)).toEqual(['on_off', 'brightness']);
    expect(button.properties.map((property) => [property.role, property.binding.state])).toEqual([
      ['press', '/devices/snzb/controls/action'],
      ['battery', '/devices/snzb/controls/battery'],
    ]);

    const parsed = fromConfig(built.config);
    expect(parsed.raw).toEqual([]);
    expect(parsed.devices[0].rows[0].bind).toEqual({ brightness: 'mdm/Channel 1', on_off: 'mdm/K1' });
  });

  it('writes the trimmed device name and no name for a blank one', () => {
    const built = toConfig({
      raw: [],
      devices: [
        device({ name: ' Щит ', rows: [{ pid: 1, name: '', type: 'switch.relay', bind: { on_off: 'r/K1' } }] }),
        device({
          id: 'x', did: 'd11', name: '', rows: [{ pid: 1, name: 'B', type: 'switch.relay', bind: { on_off: 'r/K2' } }],
        }),
      ],
    }, liveOf({}), {});

    expect(built.config.devices.map((item) => item.name)).toEqual(['Щит', undefined]);
    expect(built.config.devices[1].parts[0].name).toBe('B');
  });

  it('skips a part without a channel for a required role, drops a device left without parts and scales a level', () => {
    const live = liveOf({ 'dimmer/Level': { type: 'range', min: 0, max: 255 } });
    const built = toConfig({
      raw: [],
      devices: [
        device({ rows: [{ pid: 1, name: 'Лампа', type: 'light', bind: { brightness: 'dimmer/Level' } }] }),
        device({
          id: 'Шторы', name: 'Шторы',
          rows: [
            { pid: 1, type: 'openable.curtain', name: '', bind: { position: 'dimmer/Level' } },
            { pid: 2, type: 'light', name: 'Подсветка', bind: { brightness: 'dimmer/Level' } },
          ],
        }),
      ],
    }, live, {});

    expect(built.drafts).toEqual([{ name: 'Лампа', role: 'on_off' }, { name: 'Подсветка', role: 'on_off' }]);
    expect(built.config.devices).toHaveLength(1);
    expect(built.config.devices[0].parts.map((part) => part.pid)).toEqual([1]);
    expect(built.config.devices[0].parts[0].properties[0].binding.transform)
      .toEqual({ type: 'scale', from: { min: 0, max: 255 }, to: { min: 0, max: 100 } });
  });

  it('takes the unit of numeric properties from the part and of the others from MQTT, and skips a blank unit', () => {
    const live = liveOf({
      'msw/level': { type: 'value', readonly: true },
      'msw/battery': { type: 'value', readonly: true, units: '%' },
    });
    const sensor = (pid: number, unit: string) => ({
      pid, name: 'Уровень', type: 'sensor.number', unit,
      bind: { number: 'msw/level', battery: 'msw/battery' },
    });
    const built = toConfig({
      raw: [],
      devices: [device({ rows: [sensor(1, ' V '), sensor(2, '  ')] })],
    }, live, {});

    const [withUnit, blank] = built.config.devices[0].parts;
    expect(withUnit.properties.map((property) => [property.role, property.unit])).toEqual([
      ['number', 'V'],
      ['battery', '%'],
    ]);
    expect(blank.properties[0]).not.toHaveProperty('unit');
    const parsed = fromConfig(built.config);
    expect(parsed.devices[0].rows.map((row) => row.unit)).toEqual(['V', undefined]);
  });

  it('keeps the saved unit of a property whose control is not published now', () => {
    const parsed = fromConfig({
      schema_version: '0.7',
      devices: [{
        did: 'd10', name: 'Т',
        parts: [{
          pid: 1,
          type: 'sensor.temperature',
          properties: [{ role: 'temperature', unit: 'deg C', binding: { state: '/devices/msw/controls/Temperature' } }],
        }],
      }],
    });

    const built = toConfig(parsed, liveOf({}), parsed.orig);

    expect(built.config.devices[0].parts[0].properties[0].unit).toBe('deg C');
  });

  it('writes a numeric setting with a command and the range from meta, filling its defaults, '
    + 'and omits it without max', () => {
    const setting = (pid: number, key: string) => ({
      pid, name: key, type: 'setting.number', bind: { setting: key },
    });
    const built = toConfig({
      raw: [],
      devices: [device({ rows: [setting(1, 'msw/LED Period (s)'), setting(2, 'a/period'), setting(3, 'b/offset')] })],
    }, liveOf({
      'msw/LED Period (s)': { type: 'range', min: 1, max: 10, step: 0.5 },
      'a/period': { type: 'range', max: 10 },
      'b/offset': { type: 'value' },
    }), {});

    const [led, period, offset] = built.config.devices[0].parts;
    expect(led.properties[0]).toEqual({
      role: 'setting',
      binding: { state: '/devices/msw/controls/LED Period (s)', command: '/devices/msw/controls/LED Period (s)/on' },
      range: { min: 1, max: 10, step: 0.5 },
    });
    expect(period.properties[0].range).toEqual({ min: 0, max: 10, step: 1 });
    expect(offset.properties[0]).not.toHaveProperty('range');
  });
});

describe('connector switches', () => {
  const devices = { a: { exposure_enabled: false }, c: { exposure_enabled: true }, d: {} };
  const matter = { id: 'matter-bridge', state: 'ok' as const, expose_new_devices: true, devices };

  it.each([
    [{ did: 'c' }, {}, true], [{ did: 'a' }, {}, false], [{ did: 'b' }, {}, false], [{ did: 'd' }, {}, false],
    [{ isCreated: true }, {}, true], [{ isCreated: true }, { expose_new_devices: false }, false], [{}, {}, false],
    [{ did: 'a' }, { devices: { a: { exposure_enabled: 'yes' } as never } }, false],
  ])('switches %o on only by exposure_enabled of a record, a created one by the setting', (device, over, isOn) => {
    expect(exposureBeforeEdit({ ...matter, ...over }, device)).toBe(isOn);
  });

  it('puts a saved device under its did and a new one under its index in the config, skipping untouched ones', () => {
    const saved = device({ id: 'did:a', did: 'a' });
    const fresh = device({ id: 'new:1' });
    const other = device({ id: 'new:2' });
    const written = [{ device: saved, rows: [] }, { device: other, rows: [] }, { device: fresh, rows: [] }];

    expect(exposureBody(written, { 'matter-bridge': { 'did:a': true, 'new:1': false }, alice: { 'new:9': true } }))
      .toEqual({
        'matter-bridge': {
          devices: { a: { exposure_enabled: true } }, new_devices: { 2: { exposure_enabled: false } },
        },
      });
  });
});

describe('toConfig of a colour lamp', () => {
  const lamp = (temperature: ControlMeta) => toConfig(
    {
      devices: [device({
        rows: [{
          type: 'light',
          name: 'd',
          bind: { on_off: 'led/on', brightness: 'led/level', color_temperature: 'led/temp', color: 'led/rgb' },
        }],
      })],
      raw: [],
    },
    liveOf({
      'led/on': { type: 'switch' }, 'led/level': { type: 'range', max: 100 }, 'led/temp': temperature,
      'led/rgb': { type: 'rgb' },
    }),
    {},
  ).config.devices[0].parts[0].properties;

  it('writes the colour as rgb_hs and the temperature range of the channel, or 2700-6500 K without one', () => {
    const withRange = lamp({ type: 'range', min: 3000, max: 5000 });
    const withoutRange = lamp({ type: 'range' });

    expect(withRange.find(({ role }) => role === 'color').binding.transform).toEqual({ type: 'rgb_hs' });
    expect(withRange.find(({ role }) => role === 'color_temperature').range)
      .toEqual({ min: 3000, max: 5000, step: 100 });
    expect(withoutRange.find(({ role }) => role === 'color_temperature').range)
      .toEqual({ min: 2700, max: 6500, step: 100 });
  });
});
