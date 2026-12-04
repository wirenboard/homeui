import type { FC, SVGProps } from 'react';
import SettingsIcon from '@/assets/icons/settings.svg';
import StatsIcon from '@/assets/icons/stats.svg';
import TypeButtonIcon from '@/assets/icons/type-button.svg';
import TypeCo2Icon from '@/assets/icons/type-co2.svg';
import TypeContactIcon from '@/assets/icons/type-contact.svg';
import TypeCoverIcon from '@/assets/icons/type-cover.svg';
import TypeEnergyIcon from '@/assets/icons/type-energy.svg';
import TypeHumidityIcon from '@/assets/icons/type-humidity.svg';
import TypeIlluminanceIcon from '@/assets/icons/type-illuminance.svg';
import TypeLeakIcon from '@/assets/icons/type-leak.svg';
import TypeLightIcon from '@/assets/icons/type-light.svg';
import TypeMotionIcon from '@/assets/icons/type-motion.svg';
import TypeOccupancyIcon from '@/assets/icons/type-occupancy.svg';
import TypeOutletIcon from '@/assets/icons/type-outlet.svg';
import TypeSmokeIcon from '@/assets/icons/type-smoke.svg';
import TypeSwitchIcon from '@/assets/icons/type-switch.svg';
import TypeTemperatureIcon from '@/assets/icons/type-temperature.svg';
import i18n from '@/i18n/config';
import {
  CHANNEL_CLASSES, classify, configuratorStore, primaryRole, ROLES, rowName, rowServices, splitKey, type Adapter,
  type AdapterExports, type ChannelClass,
  type Classification, type ControlMeta, type Device, type LiveControls, type RecipeRow, type RefusedExports,
} from '@/stores/configurator';
import { devicesStore, DeviceType, type Cell } from '@/stores/devices';
import type { IncompleteChannel } from './types';

const t = i18n.t.bind(i18n);

export const TYPE_ICONS: Record<string, FC<SVGProps<SVGSVGElement>>> = {
  switch: TypeSwitchIcon,
  outlet: TypeOutletIcon,
  light: TypeLightIcon,
  cover: TypeCoverIcon,
  'setting.number': SettingsIcon,
  'sensor.number': StatsIcon,
  'sensor.button': TypeButtonIcon,
  'sensor.temperature': TypeTemperatureIcon,
  'sensor.humidity': TypeHumidityIcon,
  'sensor.co2': TypeCo2Icon,
  'sensor.illuminance': TypeIlluminanceIcon,
  'sensor.leak': TypeLeakIcon,
  'sensor.contact': TypeContactIcon,
  'sensor.motion': TypeMotionIcon,
  'sensor.occupancy': TypeOccupancyIcon,
  'sensor.smoke': TypeSmokeIcon,
  'sensor.power': TypeEnergyIcon,
  'sensor.energy': TypeEnergyIcon,
};

export const UNESCAPED = { interpolation: { escapeValue: false } };

export const controlMeta = (cell: Cell): ControlMeta => ({
  id: cell.controlId,
  type: cell.type,
  valueType: cell.valueType,
  units: cell.units,
  readonly: cell.readOnly,
  isEnum: cell.isEnum,
  enumKeys: cell.isEnum ? cell.enumValues.map((item) => String(item.value)) : undefined,
  min: cell.min,
  max: cell.max,
  step: cell.step,
});

export const classifyCell = (cell: Cell): Classification => classify(controlMeta(cell));

export const deviceControls = (deviceId: string): Cell[] =>
  devicesStore.getDeviceCells(deviceId).filter((cell) => cell.type !== 'incomplete');

const isLiveDevice = (deviceId: string) => deviceControls(deviceId).length > 0;

// wb-gpio для homeui служебный, но его входы и выходы — обычные реле и датчики контроллера.
export const isSystemDevice = (deviceId: string) =>
  deviceId !== 'wb-gpio' && devicesStore.devices.get(deviceId)?.type === DeviceType.System;

export const isVirtualDevice = (deviceId: string) => devicesStore.devices.get(deviceId)?.type === DeviceType.Virtual;

export const isModbusDevice = (deviceId: string) => devicesStore.devices.get(deviceId)?.type === DeviceType.Modbus;

export const liveControls: LiveControls = {
  meta: (deviceId, controlId) => {
    const cell = devicesStore.cells.get(`${deviceId}/${controlId}`);
    return cell && cell.type !== 'incomplete' ? controlMeta(cell) : null;
  },
};

// Устройства с каналами: сначала обычные, потом служебные, внутри по имени.
export const listDevices = (withSystem: boolean): string[] =>
  Array.from(devicesStore.devices.keys())
    .filter((id) => (withSystem || !isSystemDevice(id)) && isLiveDevice(id))
    .sort((a, b) => Number(isSystemDevice(a)) - Number(isSystemDevice(b))
      || deviceTitle(a).localeCompare(deviceTitle(b)));

export const deviceTitle = (deviceId: string) => devicesStore.devices.get(deviceId)?.name || deviceId;

// Хотя бы один привязанный контрол устройства сейчас не публикуется.
export const hasLostBinding = (device: Device) =>
  device.rows.some((row) => Object.values(row.bind).some((key) => !liveControls.meta(...splitKey(key))));

// Каналы без канала для обязательной роли: при сохранении они не пишутся.
export const incompleteChannels = (devices: Device[]): IncompleteChannel[] => devices.flatMap((device) => device.rows
  .map((row) => ({ device, name: rowName(device, row) || typeName(row.type), role: rowServices(row).missing[0] }))
  .filter(({ role }) => role));

export const formatValue = (cell: Cell | undefined): string => {
  if (!cell) {
    return '—';
  }
  if (cell.type === 'pushbutton') {
    return t('configurator.labels.value-button');
  }
  if (cell.valueType === 'boolean') {
    return cell.value ? t('configurator.labels.value-on') : t('configurator.labels.value-off');
  }
  const value = String(cell.value ?? '').trim();
  if (!value || value === '-') {
    return '—';
  }
  const units = cell.units || classifyCell(cell).units;
  return units ? `${value} ${t(`units.${units}`, units)}` : value;
};

export const typeName = (typeId: string) => t(`configurator.types.${typeId}.name`);

export const typeShortName = (typeId: string) => t(`configurator.types.${typeId}.short`);

export const roleLabel = (role: string) => t(`configurator.roles.${role}`, { defaultValue: role });

export const whyText = (classification: Classification) => t(`configurator.why.${classification.why ?? 'none'}`);

// Имя канала в приложениях: без типа и для числовых классов — имя канала,
// для прочих однозначных классов — название роли, иначе тип и имя канала.
export const defaultName = (typeId: string, cell: Cell | undefined, cls: ChannelClass) => {
  if (!typeId || CHANNEL_CLASSES[cls]?.fits.some((role) => ROLES[role].unit)) {
    return cell?.name ?? '';
  }
  return CHANNEL_CLASSES[cls]?.types.length === 1
    ? roleLabel(primaryRole(typeId, cls))
    : `${typeName(typeId)} ${cell?.name ?? ''}`.trim();
};

export const adapterLabel = (adapter: Adapter, language: string) =>
  adapter.title?.[language as 'ru' | 'en'] || adapter.title?.en || adapter.id;

export const isAdapterOn = (device: Device, adapter: Adapter) => configuratorStore.exports.switchOf(device, adapter.id);

// Why the choice of the adapter is unknown, for a state other than ok.
export const exportReason = ({ state, error, isConverterSilent }: Omit<AdapterExports, 'id'>) => {
  if (isConverterSilent) {
    return t('configurator.labels.exports-silent');
  }
  switch (state) {
    case 'stopped':
      return t('configurator.labels.exports-stopped');
    case 'error':
      // The bridge answers 503 device_metadata_unread when its device metadata file cannot be read; the converter passes the code on.
      return error?.includes('device_metadata_unread')
        ? t('configurator.labels.device-metadata-unread')
        : t('configurator.labels.exports-error', { error: error || state });
    case 'unsupported':
      return t('configurator.labels.exports-unsupported');
    case 'no_api':
      return t('configurator.labels.exports-no-api');
    default:
      return t('configurator.labels.exports-unreachable');
  }
};

// What the adapters did not take on saving: adapters with reasons, and new devices they will pass on anyway.
export const refusedText = (refused: RefusedExports[], language: string) => {
  const titled = refused.map((item) => ({
    ...item,
    title: adapterLabel(configuratorStore.adapters.find(({ id }) => id === item.id) ?? { id: item.id }, language),
  }));
  return [
    t('configurator.labels.exports-refused', {
      list: titled.map(({ title, ...item }) => `${title} (${exportReason(item)})`).join(', '),
    }),
    ...titled.filter(({ newOff }) => newOff.length).map(({ title, newOff }) =>
      t('configurator.labels.exports-refused-new', { title, names: newOff.join(', ') })),
  ].join(' ');
};

// Имя канала по рецепту: «Канал N» у повторяющихся, иначе название основной роли.
export const recipeRowName = ({ row, index }: RecipeRow) => (index
  ? t('configurator.labels.recipe-channel', { index })
  : roleLabel(primaryRole(row.type)));

// Подходит ли устройство под поиск: имя, зона, имена частей и их привязки.
export const matchesQuery = (device: Device, query: string) => {
  const needle = query.trim().toLowerCase();
  return !needle || [
    device.name,
    configuratorStore.zoneName(device.zoneId),
    ...device.rows.flatMap((row) => [rowName(device, row), ...Object.values(row.bind)]),
  ].join(' ').toLowerCase().includes(needle);
};
