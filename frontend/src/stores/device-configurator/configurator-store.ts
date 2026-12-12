import { makeAutoObservable, runInAction } from 'mobx';
import { fetchConfig, fetchRegistry, fetchStatus, postConfig } from './api';
import { hasUnit, rebind } from './catalog';
import {
  ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigSaveError, ConfigVersionError, BackendVersionError,
} from './errors';
import ExposureState from './exposure-state';
import {
  deviceName, exposureBody, fillNames, fromConfig, partLimits, renameDevice, rowProperties, SCHEMA_VERSION, stable,
  toConfig, unnamedRows,
} from './model';
import { loadSerialDevices } from './serial-devices';
import type {
  Adapter,
  BackendState,
  BuiltConfig,
  Config,
  ConfigDevice,
  Device,
  DeviceRow,
  LiveControls,
  NewDeviceRow,
  ParsedConfig,
  RoleId,
  SaveBody,
  SavedConfig,
  Selection,
  SerialDevice,
  Zone,
} from './types';
import { findZone, newZoneId, zoneNameError } from './zones';

export { ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, BackendVersionError };

const takeIds = (device: Device, rows: DeviceRow[], given: ConfigDevice) => {
  device.did = given.did;
  device.lastPid = given.last_pid;
  delete device.isCreated;
  rows.forEach((row, index) => {
    row.pid = given.parts[index].pid;
  });
};

export default class ConfiguratorStore {
  devices: Device[] = [];
  zones: Zone[] = [];
  raw: unknown[] = [];
  orig: ParsedConfig['orig'] = {};
  selection: Selection = null;
  isOverview = true;
  backendState: BackendState = 'checking';
  adapters: Adapter[] = [];
  exposure = new ExposureState(() => this.devices);
  serialDevices: Record<string, SerialDevice> = {};
  isLoading = false;
  isSaving = false;
  // The controller file failed to load: saving would overwrite it.
  isConfigLoadFailed = false;

  private _savedModel = stable({ devices: [], zones: [], raw: [] });
  private _savedOrig: ParsedConfig['orig'] = {};
  private _modifiedAt: number | null = null;
  private _newCount = 0;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get isDirty() {
    return this._snapshot() !== this._savedModel || !!Object.keys(this.exposure.pending).length;
  }

  get selected() {
    return this.selection ? this.devices.find((device) => device.id === this.selection.id) : undefined;
  }

  get usedKeys(): Set<string> {
    const used = new Set<string>();
    this.devices.forEach((device) => device.rows.forEach((row) => {
      Object.values(row.bind).forEach((key) => used.add(key));
    }));
    return used;
  }

  get nameConflicts(): Set<string> {
    const byName = new Map<string, string[]>();
    this.devices.forEach((device) => {
      const name = deviceName(device);
      if (name) {
        byName.set(name, [...(byName.get(name) ?? []), device.id]);
      }
    });
    return new Set(Array.from(byName.values()).filter((ids) => ids.length > 1).flat());
  }

  get partLimits() {
    return partLimits(this.devices, this.raw);
  }

  get nameless(): Set<string> {
    return new Set(this.devices
      .filter((device) => device.rows.length && device.did === undefined && !deviceName(device))
      .map(({ id }) => id));
  }

  // Saved devices with only draft parts: the save would drop them from the controller.
  get emptied(): Set<string> {
    return new Set(this.devices
      .filter((device) => device.did !== undefined && device.rows.length
        && device.rows.every((row) => rowProperties(row).missing.length))
      .map(({ id }) => id));
  }

  build(live: LiveControls): BuiltConfig {
    return toConfig({ devices: this.devices, zones: this.zones, raw: this.raw }, live, this.orig);
  }

  toJson(config: Config) {
    return `${JSON.stringify(config, null, 2)}\n`;
  }

  async load() {
    this.isLoading = true;
    this.isConfigLoadFailed = false;
    // Not awaited: an adapter may take seconds to answer.
    this.exposure.read(true);
    try {
      const status = await fetchStatus();
      const registry = await fetchRegistry();
      const isIncompatible = !!status?.schema_version && status.schema_version !== SCHEMA_VERSION;
      runInAction(() => {
        this.backendState = status ? 'available' : 'unavailable';
        if (isIncompatible) {
          this.backendState = 'incompatible';
        }
        this.adapters = registry ?? [];
      });
      if (isIncompatible) {
        throw new BackendVersionError(status.schema_version);
      }
      if (!status?.has_config) {
        this._apply(fromConfig(null), null);
        return;
      }
      try {
        if (status.parses === false) {
          throw new ConfigParseError(status.path);
        }
        this._apply(fromConfig(await fetchConfig()), status.modified_at ?? null);
      } catch (error) {
        runInAction(() => {
          this.isConfigLoadFailed = true;
        });
        throw error;
      }
    } finally {
      runInAction(() => {
        this.isLoading = false;
      });
    }
  }

  async save(live: LiveControls, confirmOverwrite: () => Promise<boolean>): Promise<SavedConfig | null> {
    if (this.isConfigLoadFailed) {
      throw new Error('The config on the controller was not read');
    }
    if (this.nameConflicts.size) {
      throw new Error('Device names are not unique');
    }
    if (this.nameless.size) {
      throw new Error('A device has no name');
    }
    if (this.partLimits.isOverTotal || this.partLimits.overDevices.size || unnamedRows(this.devices).size) {
      throw new Error('Too many parts or a part without a name');
    }
    if (this.emptied.size) {
      throw new Error('A saved device has no complete part');
    }
    this.isSaving = true;
    let isSent = false;
    try {
      const status = await fetchStatus();
      const built = this.build(live);
      // The saved state is what is sent: edits made meanwhile and draft parts stay unsaved.
      const sent: Pick<ParsedConfig, 'devices' | 'zones'> = JSON.parse(stable({
        devices: built.written.map(({ device, rows }) => ({ ...device, rows })), zones: this.zones,
      }));
      if (status?.has_config && status.modified_at !== this._modifiedAt && !(await confirmOverwrite())) {
        return null;
      }
      // The switches of a created device go with it: until they are read there is nothing to send.
      if (this.exposure.reading === 'loading') {
        await this.exposure.read();
      }
      this.exposure.recordCreated();
      const unasked = this.exposure.unaskedFor(this.adapters.map(({ id }) => id));
      const body: SaveBody = { config: built.config, exposure: exposureBody(built.written, this.exposure.pending) };
      isSent = true;
      const { config, outcome } = await postConfig(body);
      const saved = await fetchStatus();
      runInAction(() => {
        built.written.forEach(({ device, rows }, index) => {
          takeIds(device, rows, config.devices[index]);
          takeIds(sent.devices[index], sent.devices[index].rows, config.devices[index]);
        });
        this.devices = this.devices.filter((device) => device.rows.length);
        ({ orig: this.orig, raw: this.raw } = fromConfig(config));
        this._modifiedAt = saved?.modified_at ?? null;
        this._savedModel = stable({ ...sent, raw: this.raw });
        this._savedOrig = this.orig;
        this.exposure.take(outcome);
        this._keepSelection();
      });
      return { ...built, refused: [...unasked, ...await this.exposure.refusedAfter(body, built.written, outcome)] };
    } catch (error) {
      if (isSent) {
        await this.exposure.recover(error instanceof ConfigSaveError ? error.outcome : undefined);
      }
      throw error;
    } finally {
      runInAction(() => {
        this.isSaving = false;
      });
    }
  }

  // Replaces the model with a config from a file; it reaches the controller only on save().
  importConfig(text: string): number {
    const config = JSON.parse(text) as Config;
    if (!config || !Array.isArray(config.devices)) {
      throw new ConfigFormatError();
    }
    this.selection = null;
    this.isConfigLoadFailed = false;
    // The file has no switches: the adapters' ones stay.
    this._setModel(fromConfig(config));
    return config.devices.length;
  }

  select(selection: Selection) {
    this.selection = selection;
    this.isOverview = !selection;
  }

  showOverview() {
    this.isOverview = true;
  }

  revert() {
    this._setModel({ ...JSON.parse(this._savedModel), orig: this._savedOrig });
  }

  clearAll() {
    this.devices = [];
    this.exposure.clearEdits();
    this.selection = null;
  }

  // A taken name gets a " 2", " 3", ... suffix; a single channel is named after the device.
  addDevice(name: string, rows: NewDeviceRow[]): Device {
    const taken = new Set(this.devices.map(deviceName));
    let freeName = name;
    for (let index = 2; name.trim() && taken.has(freeName.trim()); index += 1) {
      freeName = `${name.trim()} ${index}`;
    }
    this._newCount += 1;
    const device = fillNames<Device>({
      id: `new:${this._newCount}`,
      isCreated: true,
      name: freeName,
      zoneId: '',
      rows: rows.map((row) => ({ ...row, ...(rows.length === 1 ? { name: '' } : {}) })),
    });
    this.devices.push(device);
    this.selection = { id: device.id };
    this.isOverview = false;
    return this.selected;
  }

  addRows(device: Device, rows: NewDeviceRow[]) {
    device.rows = fillNames({ ...device, rows: [...device.rows, ...rows.map((row) => ({ ...row }))] }).rows;
  }

  removeRow(device: Device, row: DeviceRow) {
    device.rows = device.rows.filter((item) => item !== row);
  }

  removeDevice(id: string) {
    this.devices = this.devices.filter((device) => device.id !== id);
    this.exposure.forget(id);
    if (this.selection?.id === id) {
      this.isOverview = true;
    }
    this._keepSelection();
  }

  async loadSerialDevices() {
    const serialDevices = await loadSerialDevices();
    runInAction(() => {
      this.serialDevices = serialDevices;
    });
  }

  setName(device: Device, name: string) {
    renameDevice(device, name);
  }

  setZone(device: Device, zoneId: string) {
    device.zoneId = zoneId;
  }

  zoneName(id: string): string {
    return this.zones.find((zone) => zone.id === id)?.name ?? '';
  }

  addZone(name: string): string {
    if (!name.trim()) {
      return '';
    }
    const found = findZone(this.zones, name);
    if (found) {
      return found.id;
    }
    const zone = { id: newZoneId(), name: name.trim() };
    this.zones.push(zone);
    return zone.id;
  }

  renameZone(id: string, name: string) {
    const zone = this.zones.find((item) => item.id === id);
    if (zone && !zoneNameError(this.zones, id, name)) {
      zone.name = name.trim();
    }
  }

  // Unrecognized config records may reference the zone too; they cannot be saved without it.
  isZoneUsed(id: string) {
    return this.devices.some((device) => device.zoneId === id)
      || this.raw.some((entry) => (entry as ConfigDevice)?.zone === id);
  }

  removeZone(id: string) {
    if (!this.isZoneUsed(id)) {
      this.zones = this.zones.filter((zone) => zone.id !== id);
    }
  }

  switchExposure(target: Device, settings: Record<string, boolean>) {
    Object.entries(settings).forEach(([adapterId, value]) => this.exposure.edit(target, adapterId, value));
  }

  updateRow(row: DeviceRow, patch: Partial<Pick<DeviceRow, 'name' | 'unit'>>) {
    Object.assign(row, patch);
  }

  changeType(row: DeviceRow, type: string, role: RoleId, name: string) {
    row.bind = rebind(row.bind, row.type, type, role);
    row.type = type;
    row.name = name;
    if (!hasUnit(type)) {
      delete row.unit;
    }
  }

  bindRole(row: DeviceRow, role: RoleId, key: string | null) {
    if (key) {
      row.bind[role] = key;
    } else {
      delete row.bind[role];
    }
  }

  private _apply(parsed: ParsedConfig, modifiedAt: number | null) {
    runInAction(() => {
      this._modifiedAt = modifiedAt;
      this._setModel(parsed);
      this._savedModel = this._snapshot();
      this._savedOrig = parsed.orig;
    });
  }

  private _setModel(parsed: ParsedConfig) {
    this.devices = parsed.devices;
    this.zones = parsed.zones;
    this.raw = parsed.raw;
    this.orig = parsed.orig;
    this.exposure.clearEdits();
    this._keepSelection();
  }

  private _snapshot() {
    return stable({ devices: this.devices, zones: this.zones, raw: this.raw });
  }

  private _keepSelection() {
    if (!this.selected) {
      this.selection = this.devices.length ? { id: this.devices[0].id } : null;
    }
  }
}
