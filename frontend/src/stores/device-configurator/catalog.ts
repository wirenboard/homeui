import type {
  ChannelClass,
  ChannelClassDef,
  Classification,
  ControlMeta,
  DeviceTypeDef,
  RoleDef,
  RoleId,
  TypeCategory,
} from './types';

export const ROLES: Record<RoleId, RoleDef> = {
  on_off: { rw: true, bool: true },
  brightness: { rw: true, scale: true },
  color_temperature: { rw: true },
  color: { rw: true },
  position: { rw: true, scale: true },
  temperature: {},
  humidity: {},
  co2: {},
  illuminance: {},
  leak: { bool: true },
  contact: { bool: true },
  motion: { bool: true },
  occupancy: { bool: true },
  smoke: { bool: true },
  power: {},
  energy: {},
  press: {},
  battery: {},
  setting: { rw: true, unit: true },
  number: { unit: true },
};

export const TYPE_CATEGORIES: TypeCategory[] = ['control', 'sensors', 'energy'];

export const DEVICE_TYPES: DeviceTypeDef[] = [
  { id: 'switch.relay', category: 'control', roles: [['on_off', true]] },
  { id: 'socket', category: 'control', roles: [['on_off', true]] },
  {
    id: 'light',
    category: 'control',
    roles: [['on_off', true], ['brightness', false], ['color_temperature', false], ['color', false]],
  },
  { id: 'openable.curtain', category: 'control', roles: [['position', true], ['on_off', false]] },
  { id: 'setting.number', category: 'control', roles: [['setting', true]], hidden: true },
  { id: 'sensor.button', category: 'control', roles: [['press', true], ['battery', false]] },
  { id: 'sensor.temperature', category: 'sensors', roles: [['temperature', true], ['battery', false]] },
  { id: 'sensor.humidity', category: 'sensors', roles: [['humidity', true], ['battery', false]] },
  { id: 'sensor.co2', category: 'sensors', roles: [['co2', true], ['battery', false]] },
  { id: 'sensor.illumination', category: 'sensors', roles: [['illuminance', true], ['battery', false]] },
  { id: 'sensor.water_leak', category: 'sensors', roles: [['leak', true], ['battery', false]] },
  { id: 'sensor.open', category: 'sensors', roles: [['contact', true], ['battery', false]] },
  { id: 'sensor.motion', category: 'sensors', roles: [['motion', true], ['battery', false]] },
  { id: 'sensor.occupancy', category: 'sensors', roles: [['occupancy', true], ['battery', false]], hidden: true },
  { id: 'sensor.smoke', category: 'sensors', roles: [['smoke', true], ['battery', false]], hidden: true },
  { id: 'sensor.number', category: 'sensors', roles: [['number', true], ['battery', false]], hidden: true },
  { id: 'sensor.power', category: 'energy', roles: [['power', true]], hidden: true },
  { id: 'sensor.energy', category: 'energy', roles: [['energy', true]], hidden: true },
];

export const CHANNEL_CLASSES: Record<ChannelClass, ChannelClassDef> = {
  bin_rw: { fits: ['on_off'], types: ['switch.relay', 'socket', 'light'] },
  bin_r: {
    fits: ['contact', 'leak', 'motion', 'occupancy', 'smoke'],
    types: ['sensor.open', 'sensor.water_leak', 'sensor.motion', 'sensor.occupancy', 'sensor.smoke'],
  },
  level: { fits: ['brightness', 'position', 'color_temperature'], types: ['light', 'openable.curtain'] },
  temp: { fits: ['temperature'], types: ['sensor.temperature'] },
  hum: { fits: ['humidity'], types: ['sensor.humidity'] },
  co2: { fits: ['co2'], types: ['sensor.co2'] },
  lux: { fits: ['illuminance'], types: ['sensor.illumination'] },
  power: { fits: ['power'], types: ['sensor.power'] },
  energy: { fits: ['energy'], types: ['sensor.energy'] },
  press: { fits: ['press'], types: ['sensor.button'] },
  battery: { fits: ['battery'], types: [] },
  setting: { fits: ['setting'], types: ['setting.number'] },
  number: { fits: ['number'], types: ['sensor.number'] },
  color: { fits: ['color'], types: [] },
  none: { fits: [], types: [] },
};

// Units in trailing parentheses of the channel name: "LED Period (s)" -> "s".
const unitsFromName = (id?: string) => /\(([^()]+)\)\s*$/.exec(id ?? '')?.[1] ?? '';

// Unitless brightness and position scales (WB and zigbee lamps).
const LEVEL_SCALES = new Set([100, 254, 255]);

// zigbee2mqtt button action values (Sonoff, Aqara, Tuya).
const PRESS_VALUES = new Set(['single', 'double', 'triple', 'long', 'hold']);

const SERVICE_IDS = /^(linkquality|modbus[ _]slave[ _]id|serial([ _]number)?)$/i;

const UNITS_CLASS: Record<string, ChannelClass> = {
  'deg C': 'temp', '%, RH': 'hum', ppm: 'co2', lx: 'lux', W: 'power', kWh: 'energy',
};

const TYPE_CLASS: Record<string, ChannelClass> = {
  temperature: 'temp', rel_humidity: 'hum', concentration: 'co2', lux: 'lux',
  power: 'power', power_consumption: 'energy',
};

export const classify = (meta: ControlMeta): Classification => {
  const type = meta.type || '';
  const units = meta.units || '';
  const numeric = (): Classification => ({
    cls: meta.readonly ? 'number' : 'setting',
    units: units || unitsFromName(meta.id),
  });
  // wb-mqtt-zigbee `available` is device connectivity, not a sensor.
  if (meta.readonly && meta.id === 'available') {
    return { cls: 'none', why: 'availability' };
  }
  if (SERVICE_IDS.test(meta.id ?? '')) {
    return { cls: 'none', why: 'service' };
  }
  if (meta.readonly && units === '%' && /batter/i.test(meta.id ?? '')) {
    return { cls: 'battery', why: 'battery' };
  }
  if (meta.isEnum) {
    const isPress = meta.readonly && meta.enumKeys?.some((key) => PRESS_VALUES.has(key));
    return isPress ? { cls: 'press' } : { cls: 'none', why: 'enum' };
  }
  switch (type) {
    case 'switch':
      return { cls: meta.readonly ? 'bin_r' : 'bin_rw' };
    case 'alarm':
      return { cls: 'bin_r' };
    // A rule's button can be pressed and still stand for a physical one: its press is a press all the same.
    case 'pushbutton':
      return { cls: 'press' };
    case 'range':
      if (units === '%' || units === 'K' || (!units && LEVEL_SCALES.has(meta.max ?? 100))) {
        return { cls: 'level' };
      }
      return numeric();
    case 'rgb':
      return { cls: 'color', why: 'color_only' };
    case 'text':
      return { cls: 'none', why: 'text' };
    case 'value':
      return UNITS_CLASS[units] ? { cls: UNITS_CLASS[units] } : numeric();
    default:
      if (TYPE_CLASS[type]) {
        return { cls: TYPE_CLASS[type] };
      }
      return meta.valueType === 'number' ? numeric() : { cls: 'none', why: 'none' };
  }
};

export const findType = (id: string): DeviceTypeDef | undefined => DEVICE_TYPES.find((type) => type.id === id);

export const typeRoles = (typeId: string) => findType(typeId).roles.map(([role]) => role);

export const hasUnit = (typeId: string) => !!ROLES[findType(typeId)?.roles[0][0]]?.unit;

export const primaryRole = (typeId: string, cls?: ChannelClass): RoleId => {
  const type = findType(typeId);
  const fits = cls ? CHANNEL_CLASSES[cls].fits : [];
  return (type.roles.find(([role]) => fits.includes(role)) ?? type.roles[0])[0];
};

// The first bound role's channel moves to `role` of the new type; the other roles stay if the new type has them.
export const rebind = (
  bind: Partial<Record<RoleId, string>>, fromType: string, toType: string, role: RoleId,
): Partial<Record<RoleId, string>> => {
  const roles = typeRoles(toType);
  const [first, ...extra] = typeRoles(fromType).filter((item) => bind[item]);
  const result: Partial<Record<RoleId, string>> = first ? { [role]: bind[first] } : {};
  extra.filter((item) => item !== role && roles.includes(item)).forEach((item) => {
    result[item] = bind[item];
  });
  return result;
};

// Required roles of the type; lamp color and color temperature require brightness.
export const requiredRoles = (typeId: string, bound: Partial<Record<RoleId, unknown>>): RoleId[] => {
  const need = findType(typeId).roles.filter(([, required]) => required).map(([role]) => role);
  if ((bound.color_temperature || bound.color) && !need.includes('brightness')) {
    need.push('brightness');
  }
  return need;
};
