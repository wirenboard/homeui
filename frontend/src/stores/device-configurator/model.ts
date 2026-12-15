import i18n from 'i18next';
import { findType, requiredRoles, ROLES, typeRoles } from './catalog';
import type {
  ConnectorExposure,
  BuiltConfig,
  Config,
  ConfigDevice,
  ConfigPart,
  ConfigProperty,
  Device,
  DeviceRow,
  Draft,
  EditorModel,
  ExposureEdits,
  ExposureChange,
  LiveControls,
  OrigBinding,
  ParsedConfig,
  RoleId,
  Zone,
} from './types';
import { sortZones } from './zones';

export const SCHEMA_VERSION = '0.7';
// The backend checks the same limits on save.
export const MAX_PARTS_TOTAL = 254;
// Of any types: Matter 1.4 tells the parts of a device apart by Common Number tags, of which there are ten.
export const MAX_PARTS = 10;

export const topicOf = (deviceId: string, controlId: string) => `/devices/${deviceId}/controls/${controlId}`;

export const parseTopic = (topic: string): { dev: string; ctl: string } | null => {
  const match = /^\/devices\/([^/]+)\/controls\/([^/]+)$/.exec(topic || '');
  return match ? { dev: match[1], ctl: match[2] } : null;
};

export const splitKey = (key: string): [string, string] => {
  const index = key.indexOf('/');
  return [key.slice(0, index), key.slice(index + 1)];
};

// Serialization with sorted keys, for comparing models.
export const stable = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(stable).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
};

// Properties of a row: bound roles in type order, then unbound required roles.
export const rowProperties = (row: DeviceRow) => {
  const roles = typeRoles(row.type).filter((role) => row.bind[role]);
  return {
    list: roles.map((role) => ({ role, key: row.bind[role] })),
    missing: requiredRoles(row.type, row.bind).filter((role) => !row.bind[role]),
  };
};

export const deviceName = (device: Pick<Device, 'name'>) => device.name.trim();

// Parts that go into the config: non-draft rows and parts of unrecognized records.
export const partLimits = (devices: Device[], raw: unknown[]) => {
  const written = (device: Device) => device.rows.filter((row) => !rowProperties(row).missing.length).length;
  const rawCount = raw.reduce<number>((sum, entry) => {
    const parts = (entry as ConfigDevice)?.parts;
    return sum + (Array.isArray(parts) ? parts.length : 0);
  }, 0);
  const count = devices.reduce((sum, device) => sum + written(device), rawCount);
  const isOverTotal = count > MAX_PARTS_TOTAL;
  const overDevices = new Set(devices.filter((device) => written(device) > MAX_PARTS).map(({ id }) => id));
  return { count, isOverTotal, overDevices, isOver: isOverTotal || !!overDevices.size };
};

export const usedKeys = (devices: Device[]): Set<string> => {
  const used = new Set<string>();
  devices.forEach((device) => device.rows.forEach((row) => {
    Object.values(row.bind).forEach((key) => used.add(key));
  }));
  return used;
};

export const nameConflicts = (devices: Device[]): Set<string> => {
  const byName = new Map<string, string[]>();
  devices.forEach((device) => {
    const name = deviceName(device);
    if (name) {
      byName.set(name, [...(byName.get(name) ?? []), device.id]);
    }
  });
  return new Set(Array.from(byName.values()).filter((ids) => ids.length > 1).flat());
};

export const nameless = (devices: Device[]): Set<string> => new Set(devices
  .filter((device) => device.rows.length && device.did === undefined && !deviceName(device))
  .map(({ id }) => id));

// Saved devices with only draft parts: the save would drop them from the controller.
export const emptied = (devices: Device[]): Set<string> => new Set(devices
  .filter((device) => device.did !== undefined && device.rows.length
    && device.rows.every((row) => rowProperties(row).missing.length))
  .map(({ id }) => id));

// Takes the did and pids the backend gave out into the device and its rows.
export const takeIds = (device: Device, rows: DeviceRow[], given: ConfigDevice): void => {
  device.did = given.did;
  device.lastPid = given.last_pid;
  delete device.isCreated;
  rows.forEach((row, index) => {
    row.pid = given.parts[index].pid;
  });
};

export const origKey = (did: string, pid: number) => `${did}/${pid}`;

const rowKeys = new WeakMap<DeviceRow, number>();
let lastRowKey = 0;

// Row key on the page: not every row has a pid, every row has a key.
export const rowKey = (row: DeviceRow) => {
  if (!rowKeys.has(row)) {
    lastRowKey += 1;
    rowKeys.set(row, lastRowKey);
  }
  return rowKeys.get(row);
};

// Name of an unnamed channel: the device name for the first, type and number for the rest.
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

// A single unnamed channel: no name is written to the config.
export const isUnnamed = (device: Pick<Device, 'rows'>, row: DeviceRow) =>
  device.rows.length === 1 && !row.name.trim();

// With several parts every one needs a name: a blank one gets the name shown for it.
export const fillNames = <T extends Pick<Device, 'name' | 'rows'>>(device: T): T => {
  const names = device.rows.map((row) => rowName(device, row));
  device.rows.forEach((row, index) => {
    row.name = device.rows.length > 1 ? names[index] : row.name;
  });
  return device;
};

// Renames a device; the part names made of its name follow it.
export const renameDevice = (device: Pick<Device, 'name' | 'rows'>, name: string) => {
  const before = device.rows.map((row) => inheritedName(device, row));
  device.name = name;
  device.rows.forEach((row, index) => {
    if (device.rows.length > 1 && (!row.name.trim() || row.name === before[index])) {
      row.name = inheritedName(device, row);
    }
  });
};

export const unnamedRows = (devices: Pick<Device, 'rows'>[]) =>
  new Set(devices.flatMap((device) => (device.rows.length > 1 ? device.rows.filter((row) => !row.name.trim()) : [])));

const isPart = (part: ConfigPart) => part && typeof part === 'object' && findType(part.type)
  && Array.isArray(part.properties) && part.properties.length
  && part.properties.every((property) => parseTopic(property?.binding?.state)
    && typeRoles(part.type).includes(property?.role as RoleId));

const toRow = (part: ConfigPart): DeviceRow => {
  const bind: DeviceRow['bind'] = {};
  part.properties.forEach((property) => {
    const topic = parseTopic(property.binding.state);
    bind[property.role as RoleId] = `${topic.dev}/${topic.ctl}`;
  });
  const unit = part.properties.find((property) => ROLES[property.role as RoleId].unit)?.unit;
  return { pid: part.pid, type: part.type, name: part.name || '', bind, ...(unit ? { unit } : {}) };
};

// TODO(INT-1287): temporary, remove a month or a few releases after 0.0.12.
// Part types renamed after Alice, for an exported file saved before.
const RENAMED_TYPES = new Map([
  ['switch', 'switch.relay'], ['outlet', 'socket'], ['cover', 'openable.curtain'], ['sensor.leak', 'sensor.water_leak'],
  ['sensor.contact', 'sensor.open'], ['sensor.illuminance', 'sensor.illumination'],
]);

const renamedType = (part: ConfigPart) => (RENAMED_TYPES.has(part?.type)
  ? { ...part, type: RENAMED_TYPES.get(part.type) }
  : part);

const withRenamedTypes = (device: ConfigDevice) => (Array.isArray(device?.parts)
  ? { ...device, parts: device.parts.map(renamedType) }
  : device);

// Config -> model: devices with an unrecognized part go to raw whole.
export const fromConfig = (config: Partial<Config> | null): ParsedConfig => {
  const devices: Device[] = [];
  const raw: unknown[] = [];
  const orig: ParsedConfig['orig'] = {};
  const list = (Array.isArray(config?.devices) ? config.devices : []).map(withRenamedTypes);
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
    if (target.rows.length === 1 && target.rows[0].name.trim() === deviceName(target)) {
      target.rows[0].name = '';
    }
    fillNames(target);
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
  // The channel is not published now: keep the original binding as is.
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
  // Value units in MQTT; numeric roles take them from the part field.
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

// Model -> config: parts missing a required role's channel go to drafts.
// With several parts every name is written, a single part's only when it differs from the device.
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
      ...(name && (device.rows.length > 1 || name !== deviceName(device)) ? { name } : {}),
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
      const { list, missing } = rowProperties(row);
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

// The switch of a device before any edit here, the one place of the contract on the page: only a record saying
// exposure_enabled exposes a device. A device created here starts as the connector's setting; one without a record - imported,
// made before the connector or while it was down - is not exposed.
export const exposureBeforeEdit = (read: ConnectorExposure, device: Pick<Device, 'did' | 'isCreated'>): boolean => {
  if (device.did === undefined) {
    return device.isCreated === true && read.expose_new_devices === true;
  }
  return read.devices?.[device.did]?.exposure_enabled === true;
};

export const exposureBody = (
  written: BuiltConfig['written'], pending: ExposureEdits,
): Record<string, ExposureChange> => {
  const body: Record<string, ExposureChange> = {};
  written.forEach(({ device }, index) => {
    Object.entries(pending).forEach(([connectorId, edits]) => {
      if (!Object.prototype.hasOwnProperty.call(edits, device.id)) {
        return;
      }
      body[connectorId] ??= { devices: {}, new_devices: {} };
      const record = { exposure_enabled: edits[device.id] };
      if (device.did === undefined) {
        body[connectorId].new_devices[String(index)] = record;
      } else {
        body[connectorId].devices[device.did] = record;
      }
    });
  });
  return body;
};
