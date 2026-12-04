import i18n from 'i18next';
import { findType, requiredRoles, ROLES } from './catalog';
import type {
  AdapterExports,
  BuiltConfig,
  Config,
  ConfigDevice,
  ConfigPart,
  ConfigProperty,
  Device,
  DeviceRow,
  Draft,
  EditorModel,
  ExportEdits,
  ExportsChange,
  LiveControls,
  OrigBinding,
  ParsedConfig,
  RoleId,
  Zone,
} from './types';
import { sortZones } from './zones';

export const SCHEMA_VERSION = '0.7';
// Те же лимиты проверяет конвертер при сохранении.
export const MAX_PARTS_TOTAL = 254;
export const MAX_PARTS = 25;

export const topicOf = (deviceId: string, controlId: string) => `/devices/${deviceId}/controls/${controlId}`;

export const parseTopic = (topic: string): { dev: string; ctl: string } | null => {
  const match = /^\/devices\/([^/]+)\/controls\/([^/]+)$/.exec(topic || '');
  return match ? { dev: match[1], ctl: match[2] } : null;
};

export const splitKey = (key: string): [string, string] => {
  const index = key.indexOf('/');
  return [key.slice(0, index), key.slice(index + 1)];
};

// Сериализация с отсортированными ключами — для сравнения моделей.
export const stable = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stable).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
};

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

// Сервисы строки: привязанные роли в порядке описания типа и обязательные роли без привязки.
export const rowServices = (row: DeviceRow) => {
  const roles = findType(row.type).roles.map(([role]) => role).filter((role) => row.bind[role]);
  return {
    list: roles.map((role) => ({ role, key: row.bind[role] })),
    missing: requiredRoles(row.type, row.bind).filter((role) => !row.bind[role]),
  };
};

export const deviceName = (device: Pick<Device, 'name'>) => device.name.trim();

// Части, которые попадут в конфиг: строки без черновиков и части нераспознанных записей.
export const partLimits = (devices: Device[], raw: unknown[]) => {
  const written = (device: Device) => device.rows.filter((row) => !rowServices(row).missing.length).length;
  const rawCount = raw.reduce<number>((sum, entry) => {
    const parts = (entry as ConfigDevice)?.parts;
    return sum + (Array.isArray(parts) ? parts.length : 0);
  }, 0);
  const count = devices.reduce((sum, device) => sum + written(device), rawCount);
  return {
    count,
    isOverTotal: count > MAX_PARTS_TOTAL,
    overDevices: new Set(devices.filter((device) => written(device) > MAX_PARTS).map(({ id }) => id)),
  };
};

export const origKey = (did: string, pid: number) => `${did}/${pid}`;

const rowKeys = new WeakMap<DeviceRow, number>();
let lastRowKey = 0;

// Ключ строки на странице: pid есть не у всех строк, а ключ — у каждой.
export const rowKey = (row: DeviceRow) => {
  if (!rowKeys.has(row)) {
    lastRowKey += 1;
    rowKeys.set(row, lastRowKey);
  }
  return rowKeys.get(row);
};

// Имя канала без своего: у первого — имя устройства, у остальных — с типом и номером.
export const inheritedName = (device: Pick<Device, 'name' | 'rows'>, row: DeviceRow) => {
  const index = device.rows.indexOf(row);
  if (index <= 0) {
    return device.name.trim();
  }
  const same = device.rows.slice(0, index + 1).filter((item) => item.type === row.type).length;
  return [device.name.trim(), i18n.t(`configurator.types.${row.type}.short`), same > 1 ? same : '']
    .filter(Boolean).join(' ');
};

export const rowName = (device: Pick<Device, 'name' | 'rows'>, row: DeviceRow) =>
  row.name.trim() || inheritedName(device, row);

// Единственный канал без своего имени: имя в конфиг не пишется.
export const isUnnamed = (device: Pick<Device, 'rows'>, row: DeviceRow) =>
  device.rows.length === 1 && !row.name.trim();

const isRole = (role: unknown): role is RoleId => typeof role === 'string' && role in ROLES;

const isPart = (part: ConfigPart) => part && typeof part === 'object' && findType(part.type)
  && Array.isArray(part.properties) && part.properties.length
  && part.properties.every((property) => parseTopic(property?.binding?.state) && isRole(property?.role));

const toRow = (part: ConfigPart): DeviceRow => {
  const bind: DeviceRow['bind'] = {};
  part.properties.forEach((property) => {
    const topic = parseTopic(property.binding.state);
    bind[property.role as RoleId] = `${topic.dev}/${topic.ctl}`;
  });
  const unit = part.properties.find((property) => ROLES[property.role as RoleId].unit)?.unit;
  return { pid: part.pid, type: part.type, name: part.name || '', bind, ...(unit ? { unit } : {}) };
};

// Конфиг -> модель: устройства с нераспознанной частью уходят в raw целиком.
export const fromConfig = (config: Partial<Config> | null): ParsedConfig => {
  const devices: Device[] = [];
  const raw: unknown[] = [];
  const orig: ParsedConfig['orig'] = {};
  const list = Array.isArray(config?.devices) ? config.devices : [];
  const zones: Zone[] = (Array.isArray(config?.zones) ? config.zones : [])
    .filter((zone) => typeof zone?.id === 'string' && typeof zone?.name === 'string')
    .map(({ id, name }) => ({ id, name }));

  list.forEach((device: ConfigDevice) => {
    if (!device || typeof device !== 'object' || !Array.isArray(device.parts) || !device.parts.length
      || !device.parts.every(isPart)) {
      raw.push(device);
      return;
    }
    device.parts.forEach((part) => {
      const key = origKey(device.did, part.pid);
      orig[key] = {};
      part.properties.forEach(({ role, binding, range, unit }) => {
        orig[key][role] = { binding, range, unit };
      });
    });
    const target: Device = {
      id: device.did === undefined ? `file:${devices.length}` : `did:${device.did}`,
      ...(device.did === undefined ? {} : { did: device.did }),
      ...(typeof device.last_pid === 'number' ? { lastPid: device.last_pid } : {}),
      name: String(device.name || '').trim(),
      zoneId: String(device.zone || ''),
      rows: device.parts.map(toRow),
    };
    target.rows.forEach((row) => {
      if (row.name.trim() === inheritedName(target, row)) {
        row.name = '';
      }
    });
    devices.push(target);
  });

  return { devices, zones, raw, orig };
};

const toNumber = (value: unknown): number | undefined => {
  const parsed = Number(value);
  return value === undefined || value === null || value === '' || Number.isNaN(parsed) ? undefined : parsed;
};

const buildProperty = (
  role: RoleId, deviceId: string, controlId: string, live: LiveControls, orig?: OrigBinding,
): ConfigProperty => {
  const topic = topicOf(deviceId, controlId);
  const meta = live.meta(deviceId, controlId);
  // Канал сейчас не публикуется — сохраняем исходную привязку без изменений.
  if (!meta && orig?.binding?.state === topic) {
    return {
      role, binding: orig.binding,
      ...(orig.range ? { range: orig.range } : {}),
      ...(orig.unit && !ROLES[role].unit ? { unit: orig.unit } : {}),
    };
  }
  const binding: ConfigProperty['binding'] = { state: topic };
  if (ROLES[role].rw) {
    binding.command = `${topic}/on`;
  }
  if (ROLES[role].bool) {
    binding.transform = { type: 'boolean' };
  } else if (role === 'color') {
    binding.transform = { type: 'rgb_hs' };
  } else if (ROLES[role].scale && meta) {
    const min = toNumber(meta.min) ?? 0;
    const max = toNumber(meta.max);
    if (max !== undefined && (min !== 0 || max !== 100)) {
      binding.transform = { type: 'scale', from: { min, max }, to: { min: 0, max: 100 } };
    }
  }
  const service: ConfigProperty = { role, binding };
  // Единицы значения в MQTT; у числовых ролей их задаёт поле части.
  if (meta?.units?.trim() && !ROLES[role].unit) {
    service.unit = meta.units.trim();
  }
  if (role === 'setting' && toNumber(meta?.max) !== undefined) {
    service.range = { min: toNumber(meta.min) ?? 0, max: toNumber(meta.max), step: toNumber(meta.step) ?? 1 };
  }
  if (role === 'color_temperature') {
    const low = toNumber(meta?.min);
    const high = toNumber(meta?.max);
    service.range = low !== undefined && high !== undefined
      ? { min: low, max: high, step: 100 }
      : { min: 2700, max: 6500, step: 100 };
  }
  return service;
};

// Модель -> конфиг: части без канала для обязательной роли уходят в drafts.
// Если частей больше одной, имя первой пишется всегда, иначе — только своё.
export const toConfig = (
  model: EditorModel & Pick<ParsedConfig, 'raw'> & Partial<Pick<ParsedConfig, 'zones'>>, live: LiveControls,
  orig: ParsedConfig['orig'],
): BuiltConfig => {
  const devices: ConfigDevice[] = [];
  const drafts: Draft[] = [];
  const written: BuiltConfig['written'] = [];

  const makePart = (device: Device, row: DeviceRow, list: { role: RoleId; key: string }[]): ConfigPart => {
    const unit = row.unit?.trim();
    const name = row.name.trim();
    const own = device.did === undefined || row.pid === undefined ? undefined : orig[origKey(device.did, row.pid)];
    return {
      ...(row.pid === undefined ? {} : { pid: row.pid }),
      type: row.type,
      ...(name && name !== inheritedName(device, row) ? { name } : {}),
      properties: list.map(({ role, key }) => {
        const property = buildProperty(role, ...splitKey(key), live, own?.[role]);
        return unit && ROLES[role].unit ? { ...property, unit } : property;
      }),
    };
  };

  model.devices.forEach((device) => {
    const rows: DeviceRow[] = [];
    const parts: ConfigPart[] = [];
    device.rows.forEach((row) => {
      const { list, missing } = rowServices(row);
      if (missing.length) {
        drafts.push({ name: rowName(device, row), role: missing[0] });
        return;
      }
      rows.push(row);
      parts.push(makePart(device, row, list));
    });
    if (!parts.length) {
      return;
    }
    const firstName = rows[0].name.trim() || deviceName(device);
    if (parts.length > 1 && !parts[0].name && firstName) {
      const { pid, type, ...rest } = parts[0];
      parts[0] = { ...(pid === undefined ? {} : { pid }), type, name: firstName, ...rest };
    }
    written.push({ device, rows });
    devices.push({
      ...(device.did === undefined ? {} : { did: device.did }),
      ...(deviceName(device) ? { name: deviceName(device) } : {}),
      ...(device.zoneId ? { zone: device.zoneId } : {}),
      ...(device.lastPid === undefined ? {} : { last_pid: device.lastPid }),
      parts,
    });
  });

  return {
    config: {
      schema_version: SCHEMA_VERSION,
      zones: sortZones(model.zones ?? []),
      devices: devices.concat(model.raw as ConfigDevice[]),
    },
    drafts,
    written,
  };
};

// The effective state by the contract: the record of the adapter, else its default; a new device has no record.
export const exportedOf = (read: AdapterExports, did?: string): boolean => {
  const record = did === undefined ? undefined : read.devices?.[did];
  return typeof record?.enabled === 'boolean' ? record.enabled : read.default === true;
};

// A saved device goes by did, a new one by its index in config.devices.
export const exportsBody = (
  written: BuiltConfig['written'], pending: ExportEdits,
): Record<string, ExportsChange> => {
  const body: Record<string, ExportsChange> = {};
  written.forEach(({ device }, index) => {
    Object.entries(pending).forEach(([adapterId, edits]) => {
      if (!Object.prototype.hasOwnProperty.call(edits, device.id)) {
        return;
      }
      body[adapterId] ??= { devices: {}, new: {} };
      const record = { enabled: edits[device.id] };
      if (device.did === undefined) {
        body[adapterId].new[String(index)] = record;
      } else {
        body[adapterId].devices[device.did] = record;
      }
    });
  });
  return body;
};
