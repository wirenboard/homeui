import { MAX_PARTS } from './model';
import {
  recipeModelTitle, recipeRows, recipeSkipped, serialDeviceId,
} from './recipes';

const binds = (deviceId: string, controlIds: string[], used: string[] = []) =>
  recipeRows(deviceId, controlIds, new Set(used))?.map(({ row, index }) => [row.type, row.bind, index]);

describe('recipeRows', () => {
  it('has no recipe for a model with modes, a device that is not WB over Modbus or a config type without one', () => {
    expect(recipeRows('wb-none_1', ['Channel 1'], new Set())).toBeNull();
    expect(recipeRows('wb-gpio', ['A1_OUT'], new Set())).toBeNull();
    expect(recipeRows('wb-mr6cv3_137', ['K1'], new Set(), () => true, { deviceType: 'WB-NONE', params: {} }))
      .toBeNull();
  });

  it('makes WB-MSW v.4 sensors only of the controls the device really has', () => {
    expect(binds('wb-msw-v4_90', ['Temperature', 'Humidity', 'Illuminance', 'Buzzer'])).toEqual([
      ['sensor.temperature', { temperature: 'wb-msw-v4_90/Temperature' }, null],
      ['sensor.humidity', { humidity: 'wb-msw-v4_90/Humidity' }, null],
      ['sensor.illumination', { illuminance: 'wb-msw-v4_90/Illuminance' }, null],
    ]);
  });

  it('numbers the relays and skips the ones already used in another device', () => {
    const controls = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'Input 1'];

    expect(binds('wb-mrps6_12', controls, ['wb-mrps6_12/K2'])?.map(([, bind, index]) => [bind, index])).toEqual(
      [1, 3, 4, 5, 6].map((index) => [{ on_off: `wb-mrps6_12/K${index}` }, index]),
    );
  });

  it('joins the switch and the level of a WB-MDM3 channel into one light, brightness being optional', () => {
    expect(binds('wb-mdm3_7', ['K1', 'Channel 1', 'K2', 'Channel 3'])).toEqual([
      ['light', { on_off: 'wb-mdm3_7/K1', brightness: 'wb-mdm3_7/Channel 1' }, 1],
      ['light', { on_off: 'wb-mdm3_7/K2' }, 2],
    ]);
  });

  it('takes only the outputs of a WB-MR6C that fit the role: a pair in the curtain mode is read-only', () => {
    const controls = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'Curtain 1 Open', 'Curtain 1 Close'];
    const isWritable = (controlId: string) => !['K1', 'K2'].includes(controlId);

    const rows = recipeRows('wb-mr6cv3_137', controls, new Set(), isWritable);

    expect(rows.map(({ row, index }) => [row.bind.on_off, index])).toEqual(
      [3, 4, 5, 6].map((index) => [`wb-mr6cv3_137/K${index}`, index]),
    );
    expect(recipeSkipped('wb-mr6cv3_137', controls)).toBe(1);
    expect([recipeSkipped('wb-mr3_5', ['K1', 'K2', 'K3']), recipeSkipped('wb-msw-v4_90', ['Temperature'])])
      .toEqual([0, 0]);
  });
});

describe('recipes with the wb-mqtt-serial config', () => {
  const relay = (params: Record<string, unknown>) => ({ deviceType: 'WB-MR6C v.3', params });
  const controls = ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
  const outputs = (deviceId: string, serial: ReturnType<typeof relay>) =>
    recipeRows(deviceId, controls, new Set(), () => true, serial)?.map(({ index }) => index);

  it('finds the recipe by the device type, so a renamed device still gets it', () => {
    expect(outputs('kitchen-relays', relay({}))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(recipeRows('kitchen-relays', controls, new Set())).toBeNull();
  });

  it('leaves out the pair of outputs that the config puts into the curtain mode', () => {
    expect(outputs('wb-mr6cv3_137', relay({ curtain1_mode: 1, curtain2_mode: 0 }))).toEqual([3, 4, 5, 6]);
    expect(outputs('wb-mr6cv3_137', relay({ curtain2_mode: 1, curtain3_mode: 1 }))).toEqual([1, 2]);
  });

  it('builds the MQTT id of a config entry: its own id or the model with the address', () => {
    expect(serialDeviceId('WB-MSW v.4', '90')).toBe('wb-msw-v4_90');
    expect(serialDeviceId('WB-MSW v.4', '90', 'hall')).toBe('hall');
    expect(serialDeviceId('WB-NONE', '42')).toBeNull();
  });
});

describe('recipe models', () => {
  it('names the model of a device by its id or by the type from the config, null without a recipe', () => {
    expect(recipeModelTitle('wb-mdm3_7')).toBe('WB-MDM3');
    expect(recipeModelTitle('dimmer', { deviceType: 'tpl1_wb_mdm3', params: {} })).toBe('WB-MDM3');
    expect(recipeModelTitle('wb-none_1')).toBeNull();
  });

  it.each([
    ['WB-MDM3-since-fw-2.12', 'wb-mdm3', 'WB-MDM3'],
    ['wb_ups_v3', 'wb_ups_v3', 'WB-UPS v.3'],
    ['WB-LED-since-fw-3.8', 'wb-led', 'WB-LED'],
  ])('serves the %s template as %s, titled %s by the id and under a renamed id', (deviceType, model, title) => {
    expect(serialDeviceId(deviceType, '7')).toBe(`${model}_7`);
    expect(recipeModelTitle(`${model}_7`)).toBe(title);
    expect(recipeModelTitle('renamed', { deviceType, params: {} })).toBe(title);
  });
});

describe('recipes of particular models', () => {
  const controlsOf = (deviceId: string, controlIds: string[]) =>
    recipeRows(deviceId, controlIds, new Set()).map(({ row }) => Object.values(row.bind)[0].split('/')[1]);

  it('makes a WB-LED RGB lamp and a white lamp in the RGB+W mode', () => {
    const key = (controlId: string) => `wb-led_42/${controlId}`;
    const controls = [
      'RGB Strip', 'RGB Palette', 'RGB Strip Hue', 'RGB Strip Brightness', 'Hue Changing',
      'Channel 4', 'Channel 4 Brightness',
    ];

    expect(recipeRows('wb-led_42', controls, new Set()).map(({ row }) => row.bind)).toEqual([
      { on_off: key('RGB Strip'), brightness: key('RGB Strip Brightness'), color: key('RGB Palette') },
      { on_off: key('Channel 4'), brightness: key('Channel 4 Brightness') },
    ]);
  });

  it('takes the total power and energy of a WB-MAP12E channel unless it has none, then its phases', () => {
    const controls = [
      'Ch 1 Total P', 'Ch 1 Total AP energy', 'Ch 1 P L1', 'Ch 1 AP energy L1', 'Ch 1 Total Q', 'Urms L1',
      'Ch 3 P L1', 'Ch 3 AP energy L1', 'Ch 3 P L2', 'Ch 3 AP energy L2', 'Ch 3 Total N', 'Ch 3 Irms L1',
      'Ch 4 P L1', 'Ch 4 AP energy L1', 'Frequency',
    ];

    expect(controlsOf('wb-map12e_35', controls)).toEqual([
      'Ch 1 Total P', 'Ch 1 Total AP energy',
      'Ch 3 P L1', 'Ch 3 AP energy L1', 'Ch 3 P L2', 'Ch 3 AP energy L2', 'Ch 4 P L1', 'Ch 4 AP energy L1',
    ]);
  });
});

describe('WB-MWAC v.2 recipe', () => {
  const controls = [
    'P1 Volume', 'P2 Volume', 'Input F1', 'Input F1 Counter', 'Input F2', 'Input F3', 'Input F4', 'Input F5',
    'Input S6',
    'Output K1', 'Output K2', 'Leakage Mode', 'Leakage Mode Reset', 'Cleaning Mode', 'Buzzer', 'Serial',
  ];
  const made = (params: Record<string, unknown>) =>
    recipeRows('WB-MWAC', controls, new Set(), () => true, { deviceType: 'WB-MWAC-v2 ver2', params })
      .map(({ row }) => `${row.type} ${Object.values(row.bind)[0].split('/')[1]}`);

  it('makes the leak flag, the leak inputs, the valves and the cleaning mode, in groups, but no water meters', () => {
    expect(made({})).toEqual([
      'sensor.water_leak Leakage Mode',
      'sensor.water_leak Input F1', 'sensor.water_leak Input F2', 'sensor.water_leak Input F3',
      'sensor.water_leak Input F4', 'sensor.water_leak Input F5',
      'switch.relay Output K1', 'switch.relay Output K2',
      'switch.relay Cleaning Mode',
    ]);
  });

  it('fits into one device with every input set as a leak sensor', () => {
    expect(made({ in6_mode: 5 })).toHaveLength(MAX_PARTS);
  });

  it('takes only the inputs that the config sets as leak sensors, the sixth one included', () => {
    const leaks = made({ in1_mode: 6, in2_mode: 3, in3_mode: 5, in6_mode: 5 })
      .filter((row) => row.startsWith('sensor.water_leak Input'));

    expect(leaks).toEqual([
      'sensor.water_leak Input F3', 'sensor.water_leak Input F4', 'sensor.water_leak Input F5',
      'sensor.water_leak Input S6',
    ]);
  });
});
