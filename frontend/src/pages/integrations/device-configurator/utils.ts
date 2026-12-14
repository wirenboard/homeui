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
  CHANNEL_CLASSES, classify, configuratorStore, primaryRole, ROLES, rowName, rowProperties, splitKey, type Adapter,
  type AdapterExposure, type ChannelClass,
  type Classification, type ControlMeta, type Device, type LiveControls, type RecipeRow, type RefusedExposure,
} from '@/stores/device-configurator';
import { devicesStore, DeviceType, type Cell } from '@/stores/devices';
import type { IncompleteChannel } from './types';

const t = i18n.t.bind(i18n);

export const TYPE_ICONS: Record<string, FC<SVGProps<SVGSVGElement>>> = {
  'switch.relay': TypeSwitchIcon,
  socket: TypeOutletIcon,
  light: TypeLightIcon,
  'openable.curtain': TypeCoverIcon,
  'setting.number': SettingsIcon,
  'sensor.number': StatsIcon,
  'sensor.button': TypeButtonIcon,
  'sensor.temperature': TypeTemperatureIcon,
  'sensor.humidity': TypeHumidityIcon,
  'sensor.co2': TypeCo2Icon,
  'sensor.illumination': TypeIlluminanceIcon,
  'sensor.water_leak': TypeLeakIcon,
  'sensor.open': TypeContactIcon,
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

// wb-gpio is a system device, but its inputs and outputs are regular relays and sensors.
export const isSystemDevice = (deviceId: string) =>
  deviceId !== 'wb-gpio' && devicesStore.devices.get(deviceId)?.type === DeviceType.System;

export const isVirtualDevice = (deviceId: string) => devicesStore.devices.get(deviceId)?.type === DeviceType.Virtual;

export const liveControls: LiveControls = {
  meta: (deviceId, controlId) => {
    const cell = devicesStore.cells.get(`${deviceId}/${controlId}`);
    return cell && cell.type !== 'incomplete' ? controlMeta(cell) : null;
  },
};

export const listDevices = (withSystem: boolean): string[] =>
  Array.from(devicesStore.devices.keys())
    .filter((id) => (withSystem || !isSystemDevice(id)) && isLiveDevice(id))
    .sort((a, b) => Number(isSystemDevice(a)) - Number(isSystemDevice(b))
      || deviceTitle(a).localeCompare(deviceTitle(b)));

export const deviceTitle = (deviceId: string) => devicesStore.devices.get(deviceId)?.name || deviceId;

export const deviceLabel = (device: Device | null) => device?.name || t('configurator.labels.new-device');

export const hasLostBinding = (device: Device) =>
  device.rows.some((row) => Object.values(row.bind).some((key) => !liveControls.meta(...splitKey(key))));

// Channels missing a control for a required role; they are not saved.
export const incompleteChannels = (devices: Device[]): IncompleteChannel[] => devices.flatMap((device) => device.rows
  .map((row) => ({ device, name: rowName(device, row) || typeName(row.type), role: rowProperties(row).missing[0] }))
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
  if (cell.isEnum) {
    return cell.getEnumName(value);
  }
  const units = cell.units || classifyCell(cell).units;
  return units ? `${value} ${t(`units.${units}`, units)}` : value;
};

// The shortest name limit of the apps: Matter takes 32 bytes of UTF-8.
export const MAX_NAME_BYTES = 32;

const utf8 = new TextEncoder();

export const nameBytes = (name: string) => utf8.encode(name.trim()).length;

// Cut as the Matter bridge cuts: whole characters, no trailing space.
export const cutName = (name: string) => {
  let bytes = 0;
  const kept = Array.from(name.trim()).filter((char) => {
    bytes += utf8.encode(char).length;
    return bytes <= MAX_NAME_BYTES;
  });
  return kept.join('').trimEnd();
};

export const typeName = (typeId: string) => t(`configurator.types.${typeId}.name`);

export const typeShortName = (typeId: string) => t(`configurator.types.${typeId}.short`);

export const roleLabel = (role: string) => t(`configurator.roles.${role}`, { defaultValue: role });

export const whyText = (classification: Classification) => t(`configurator.why.${classification.why ?? 'none'}`);

// Channel name in apps: the channel name without a type or for numeric classes,
// the role title for other unambiguous classes, else type and channel name.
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

export const isSwitchedOnFor = (device: Device, adapter: Adapter) =>
  configuratorStore.exposure.switchOf(device, adapter.id);

export const exposureReason = ({ state, error, isBackendSilent }: Omit<AdapterExposure, 'id'>) => {
  if (isBackendSilent) {
    return t('configurator.labels.exposure-silent');
  }
  switch (state) {
    case 'stopped':
      return t('configurator.labels.exposure-stopped');
    case 'error':
      // The bridge answers 503 device_metadata_unread when it cannot read its metadata file.
      return error?.includes('device_metadata_unread')
        ? t('configurator.labels.device-metadata-unread')
        : t('configurator.labels.exposure-error', { error: error || state });
    case 'unsupported':
      return t('configurator.labels.exposure-unsupported');
    case 'no_api':
      return t('configurator.labels.exposure-no-api');
    default:
      return t('configurator.labels.exposure-unreachable');
  }
};

export const refusedText = (refused: RefusedExposure[], language: string) => {
  const titled = refused.map((item) => ({
    ...item,
    title: adapterLabel(configuratorStore.adapters.find(({ id }) => id === item.id) ?? { id: item.id }, language),
  }));
  return [
    t('configurator.labels.exposure-refused', {
      list: titled.map(({ title, ...item }) => `${title} (${exposureReason(item)})`).join(', '),
    }),
    ...titled.filter(({ newOn }) => newOn.length).map(({ title, newOn, isUnasked }) =>
      t(`configurator.labels.exposure-${isUnasked ? 'unasked' : 'refused'}-new`, { title, names: newOn.join(', ') })),
  ].join(' ');
};

export const recipeRowName = ({ row, index }: RecipeRow) => (index
  ? t('configurator.labels.recipe-channel', { index })
  : roleLabel(primaryRole(row.type)));

export const matchesQuery = (device: Device, query: string) => {
  const needle = query.trim().toLowerCase();
  return !needle || [
    device.name,
    configuratorStore.zoneName(device.zoneId),
    ...device.rows.flatMap((row) => [rowName(device, row), ...Object.values(row.bind)]),
  ].join(' ').toLowerCase().includes(needle);
};
