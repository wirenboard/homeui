import { Conditions } from '@/stores/device-manager/device-tab/device-settings-editor/conditions';
import { findType } from './catalog';
import type {
  NewDeviceRow, RecipeFit, RecipeModel, RecipeRow, RoleId, SerialDevice, WbRecipe, WbRecipeChannel,
} from './types';

// Meter power and energy: per-channel totals, else per phase.
const meterChannels = (prefix: string): WbRecipeChannel[] => [
  { type: 'sensor.power', bind: { power: `${prefix}Total P` } },
  { type: 'sensor.energy', bind: { energy: `${prefix}Total AP energy` } },
  ...[1, 2, 3].flatMap((phase): WbRecipeChannel[] => [
    { type: 'sensor.power', bind: { power: `${prefix}P L${phase}` }, unless: `${prefix}Total P` },
    {
      type: 'sensor.energy',
      bind: { energy: `${prefix}AP energy L${phase}` },
      unless: `${prefix}Total AP energy`,
    },
  ]),
];

// Channel sets of WB models; {n} in a control name is the channel number from 1 to repeat.
// Only models without modes: their control set does not depend on settings.
const RECIPES: WbRecipe[] = [
  {
    models: { 'wb-msw-v4': 'WB-MSW v.4' },
    channels: [
      { type: 'sensor.temperature', bind: { temperature: 'Temperature' } },
      { type: 'sensor.humidity', bind: { humidity: 'Humidity' } },
      { type: 'sensor.co2', bind: { co2: 'CO2' } },
      { type: 'sensor.illuminance', bind: { illuminance: 'Illuminance' } },
    ],
  },
  {
    models: { 'wb-ms-thls-v2': 'WB-MS-THLS v.2' },
    channels: [
      { type: 'sensor.temperature', bind: { temperature: 'Temperature' } },
      { type: 'sensor.humidity', bind: { humidity: 'Humidity' } },
      { type: 'sensor.illuminance', bind: { illuminance: 'Illuminance' } },
    ],
  },
  {
    models: { 'wb-mrps6': 'WB-MRPS6', 'wb-mr6lv': 'WB-MR6LV', 'wb-mr3lv': 'WB-MR3LV' },
    repeat: 6,
    counts: { 'WB-MR3LV': 3 },
    split: 'index',
    channels: [{ type: 'switch', suggest: 'light', bind: { on_off: 'K{n}' } }],
  },
  {
    models: {
      'wb-mr6c': 'WB-MR6C',
      'wb-mr6cv3': 'WB-MR6C v.3',
      'wb-mr6cu': 'WB-MR6CU',
      'wb-mr6c-nc': 'WB-MR6C-NC',
      'wb-mr3': 'WB-MR3',
      'wb-mrm2-mini': 'WB-MRM2-mini-NO-inputs',
    },
    repeat: 6,
    counts: { 'WB-MR3': 3, 'WB-MRM2-mini-NO-inputs': 2 },
    split: 'index',
    // Output pairs in curtain mode are excluded: the drive controls them, their K is read-only.
    channels: [{
      type: 'switch',
      suggest: 'light',
      bind: { on_off: 'K{n}' },
      condition: 'isDefined(curtain{pair}_mode)==0||curtain{pair}_mode==0',
    }],
    skipped: 'Curtain {n} Open',
  },
  {
    // External 1-Wire sensors are skipped: controls do not show which are connected.
    models: { 'wb-ms': 'tpl1_wb_ms_v2' },
    channels: [
      { type: 'sensor.temperature', bind: { temperature: 'Temperature' } },
      { type: 'sensor.humidity', bind: { humidity: 'Humidity' } },
      { type: 'sensor.illuminance', bind: { illuminance: 'Illuminance' } },
    ],
  },
  {
    // One sensor per input: the first bus sensor in the new template.
    models: { 'wb-m1w2': 'WB-M1W2 v.3 MULTIPLE W1' },
    repeat: 2,
    split: 'row',
    controlNames: true,
    channels: [
      { type: 'sensor.temperature', bind: { temperature: 'External Sensor {n}' } },
      { type: 'sensor.temperature', bind: { temperature: 'Temperature {n}:1' } },
    ],
  },
  {
    // 0-10 V outputs usually drive dimmable light drivers.
    models: { 'wb-mao4': 'tpl1_wb_mao4' },
    repeat: 4,
    split: 'index',
    channels: [{
      type: 'light',
      bind: { on_off: 'Channel {n} Switch', brightness: 'Channel {n} Dimming Level' },
    }],
  },
  {
    models: { 'wb-map12e': 'WB-MAP12E fw2' },
    repeat: 4,
    split: 'index',
    controlNames: true,
    channels: meterChannels('Ch {n} '),
  },
  {
    models: { 'wb-map3e': 'WB-MAP3E fw2', 'wb-map3et': 'WB-MAP3ET' },
    controlNames: true,
    channels: meterChannels(''),
  },
  {
    models: { 'wb-map6s': 'WB-MAP6S fw2' },
    repeat: 6,
    split: 'index',
    controlNames: true,
    channels: [
      { type: 'sensor.power', bind: { power: 'P {n}' } },
      { type: 'sensor.energy', bind: { energy: 'AP energy {n}' } },
    ],
  },
  {
    // Leak protection: common leak flag, inputs in sensor mode, valves and water meters.
    models: { 'wb-mwac-v2': 'WB-MWAC-v2 ver2' },
    repeat: 5,
    counts: { 'WB-MWAC-v2 ver2': 1 },
    controlNames: true,
    byChannel: true,
    channels: [
      { type: 'sensor.leak', bind: { leak: 'Leakage Mode' } },
      {
        type: 'sensor.leak',
        bind: { leak: 'Input F{n}' },
        condition: 'isDefined(in{n}_mode)==0||in{n}_mode==5',
      },
      // Input 6 is a plain input by default; it is a leak sensor only by setting.
      { type: 'sensor.leak', bind: { leak: 'Input S6' }, condition: 'in6_mode==5' },
      { type: 'switch', bind: { on_off: 'Output K{n}' } },
      { type: 'switch', bind: { on_off: 'Cleaning Mode' } },
      { type: 'sensor.number', bind: { number: 'P{n} Volume' } },
    ],
  },
  {
    // Metering relay: each output has its own power and energy.
    models: { 'wb-mrwm2': 'WB-MRWM2' },
    repeat: 2,
    split: 'index',
    controlNames: true,
    channels: [
      { type: 'switch', suggest: 'light', bind: { on_off: 'K{n}' } },
      { type: 'sensor.power', bind: { power: 'P L{n}' } },
      { type: 'sensor.energy', bind: { energy: 'AP energy L{n}' } },
    ],
  },
  {
    // The UPS has nothing to control; only readings go to apps.
    models: { wb_ups_v3: 'wb_ups_v3' },
    controlNames: true,
    channels: [
      { type: 'sensor.number', bind: { number: 'battery_charge_level' } },
      { type: 'sensor.number', bind: { number: 'input_voltage' } },
      { type: 'sensor.number', bind: { number: 'output_voltage' } },
      { type: 'sensor.number', bind: { number: 'charging_input_current' } },
      { type: 'sensor.temperature', bind: { temperature: 'battery_temperature' } },
    ],
  },
  {
    // The strip mode defines the control set, so lamps of all modes are listed;
    // those whose controls exist are created.
    models: { 'wb-led': 'WB-LED' },
    repeat: 4,
    split: 'row',
    counts: { 'WB-LED': 1 },
    controlNames: true,
    channels: [
      {
        type: 'light',
        bind: { on_off: 'RGB Strip', brightness: 'RGB Strip Brightness', color: 'RGB Palette' },
      },
      { type: 'light', bind: { on_off: 'Channel {n}', brightness: 'Channel {n} Brightness' } },
      { type: 'light', bind: { on_off: 'Channels 1_2', brightness: 'Channels 1_2 Brightness' } },
      { type: 'light', bind: { on_off: 'Channels 3_4', brightness: 'Channels 3_4 Brightness' } },
      { type: 'light', bind: { on_off: 'Channels 1_2_3_4', brightness: 'Channels 1_2_3_4 Brightness' } },
      {
        type: 'light',
        bind: { on_off: 'CCT{n}', brightness: 'CCT{n} Brightness', color_temperature: 'CCT{n} Temperature' },
      },
    ],
  },
  {
    models: { 'wb-mdm3': 'tpl1_wb_mdm3' },
    repeat: 3,
    split: 'index',
    channels: [{ type: 'light', bind: { on_off: 'K{n}', brightness: 'Channel {n}' } }],
  },
];

// Templates of one model for different firmware versions.
const TYPE_ALIASES: Record<string, string> = {
  'WB-LED-since-fw-3.8': 'WB-LED',
  'WB-MDM3': 'tpl1_wb_mdm3',
  'WB-MDM3-since-fw-2.12': 'tpl1_wb_mdm3',
  'WB-MS v.2': 'tpl1_wb_ms_v2',
  'WB-MS-v2-since-fw-4.36': 'tpl1_wb_ms_v2',
  'WB-M1W2 BUTTONS': 'WB-M1W2 v.3 MULTIPLE W1',
  'WB-MAO4': 'tpl1_wb_mao4',
  'WB-MAO4-since-fw-2.9': 'tpl1_wb_mao4',
  'WB-MAP3E': 'WB-MAP3E fw2',
  'WB-MAP6S': 'WB-MAP6S fw2',
  'WB-MWAC-v2': 'WB-MWAC-v2 ver2',
};

const typeOf = (serial: SerialDevice) => TYPE_ALIASES[serial.deviceType] ?? serial.deviceType;

// Product titles where the template type is unfit for display or shared by several products.
const TITLES: Record<string, string> = {
  tpl1_wb_mdm3: 'WB-MDM3',
  wb_ups_v3: 'WB-UPS v.3',
  'WB-MRM2-mini-NO-inputs': 'WB-MRM2-mini',
  'WB-MR6C': 'WB-MR6C v.2, WB-MR6LV/HV',
  'WB-MR3': 'WB-MR3LV/HV, WB-MRWL3',
  tpl1_wb_ms_v2: 'WB-MS v.2',
  'WB-M1W2 v.3 MULTIPLE W1': 'WB-M1W2 v.3',
  tpl1_wb_mao4: 'WB-MAO4',
  'WB-MAP12E fw2': 'WB-MAP12E',
  'WB-MAP3E fw2': 'WB-MAP3E',
  'WB-MAP6S fw2': 'WB-MAP6S',
  'WB-MWAC-v2 ver2': 'WB-MWAC v.2',
};

// Identical channels are shown as one type with a count.
const modelsOf = (recipe: WbRecipe): RecipeModel[] => {
  const types = Array.from(new Set(recipe.channels.map((channel) => channel.type)));
  const same = types.length === 1 ? recipe.channels.length : 1;
  return Object.values(recipe.models).map((deviceType) => ({
    title: TITLES[deviceType] ?? deviceType,
    types,
    count: recipe.counts?.[deviceType] ?? recipe.repeat ?? same,
  }));
};

// Have a recipe but are hidden from the model list: old templates of current products
// and discontinued products.
const UNLISTED = new Set(['WB-MR6LV', 'WB-MR3LV', 'WB-MR6C-NC', 'WB-MS-THLS v.2']);

// Models with a recipe shown to the user.
export const recipeModels = (): RecipeModel[] => RECIPES.flatMap(modelsOf)
  .filter(({ title }) => !UNLISTED.has(title));

// Recipe by the model from the port config, else from a "model_address" id.
const findRecipe = (deviceId: string, serial?: SerialDevice) => {
  if (serial) {
    return RECIPES.find((recipe) => Object.values(recipe.models).includes(typeOf(serial)));
  }
  const model = /^(.+)_\d+$/.exec(deviceId)?.[1];
  return RECIPES.find((recipe) => model in recipe.models);
};

// MQTT device id from a port config entry; null if the model has no recipe.
export const serialDeviceId = (deviceType: string, slaveId: string | number, id?: string) => {
  const model = RECIPES.flatMap((recipe) => Object.entries(recipe.models))
    .find(([, type]) => type === (TYPE_ALIASES[deviceType] ?? deviceType))?.[0];
  return id || (model ? `${model}_${slaveId}` : null);
};

const conditions = new Conditions();

// Evaluates a wb-mqtt-serial template condition over device params from the port config.
const holds = (condition: string, params: Record<string, unknown>) => {
  const names = Array.from(new Set(condition.match(/[A-Za-z_]\w*/g))).filter((name) => name !== 'isDefined');
  return !!conditions.getFunction(condition, names)?.(...names.map((name) => params[name]));
};

// Rows from the model recipe; null if none. Only existing, free, role-fitting controls are taken;
// a channel without a control for a required role is skipped.
export const recipeRows = (
  deviceId: string, controlIds: string[], used: Set<string>, isFit: RecipeFit = () => true, serial?: SerialDevice,
): RecipeRow[] | null => {
  const recipe = findRecipe(deviceId, serial);
  if (!recipe) {
    return null;
  }
  const isFree = (controlId: string) => controlIds.includes(controlId) && !used.has(`${deviceId}/${controlId}`);
  const rows: RecipeRow[] = [];
  const places: number[] = [];

  for (let index = 1; index <= (recipe.repeat ?? 1); index += 1) {
    const place = (text: string) => text
      .replace(/{n}/g, String(index))
      .replace(/{pair}/g, String(Math.ceil(index / 2)));
    recipe.channels.forEach(({
      type, bind, condition, unless, suggest,
    }, position) => {
      if (unless && controlIds.includes(place(unless))) {
        return;
      }
      // A channel without a number in its control names is taken once.
      if (index > 1 && !Object.values(bind).some((controlId) => controlId.includes('{'))) {
        return;
      }
      if (condition && !holds(place(condition), serial?.params ?? {})) {
        return;
      }
      const row: NewDeviceRow = { type, name: '', bind: {} };
      const roles = findType(type).roles;
      const isComplete = roles.every(([role, isRequired]) => {
        const controlId = bind[role] && place(bind[role]);
        if (controlId && isFree(controlId) && isFit(controlId, role)) {
          row.bind[role as RoleId] = `${deviceId}/${controlId}`;
          return true;
        }
        return !isRequired;
      });
      if (isComplete) {
        rows.push({
          row,
          index: recipe.repeat ? index : null,
          ...(recipe.controlNames ? { byControl: true } : {}),
          ...(suggest ? { suggest } : {}),
        });
        places.push(position);
      }
    });
  }
  // Channels go by number; with byChannel, grouped in recipe order.
  return recipe.byChannel
    ? rows.map((row, at) => ({ row, at })).sort((a, b) => places[a.at] - places[b.at] || a.at - b.at)
      .map(({ row }) => row)
    : rows;
};

// How many device parts the recipe skips due to mode, e.g. relay curtain drives.
export const recipeSkipped = (deviceId: string, controlIds: string[], serial?: SerialDevice) => {
  const { skipped, repeat = 1 } = findRecipe(deviceId, serial) ?? {};
  return skipped
    ? Array.from({ length: repeat }, (_, index) => skipped.replace('{n}', String(index + 1)))
      .filter((controlId) => controlIds.includes(controlId)).length
    : 0;
};

// Device model title from recipes; null if there is no recipe.
export const recipeModelTitle = (deviceId: string, serial?: SerialDevice) => {
  const recipe = findRecipe(deviceId, serial);
  const deviceType = serial ? typeOf(serial) : recipe?.models[/^(.+)_\d+$/.exec(deviceId)?.[1]];
  return recipe ? TITLES[deviceType] ?? deviceType : null;
};

// How the device splits into separate devices: per channel, per channel number or not (null).
export const recipeSplit = (deviceId: string, serial?: SerialDevice) => findRecipe(deviceId, serial)?.split ?? null;
