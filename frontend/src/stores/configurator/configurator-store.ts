import { makeAutoObservable, runInAction } from 'mobx';
import { fetchAdapters, fetchStatus } from './backend';
import { findType, hasUnit } from './catalog';
import {
  ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, ConverterVersionError,
} from './errors';
import { clone, deviceName, fromConfig, MAX_PARTS, MAX_PARTS_TOTAL, SCHEMA_VERSION, stable, toConfig } from './model';
import { loadSerialDevices } from './serial-devices';
import type {
  Adapter,
  BackendState,
  BuiltConfig,
  Config,
  ConfigDevice,
  Device,
  DeviceRow,
  EditorModel,
  LiveControls,
  NewDeviceRow,
  ParsedConfig,
  RoleId,
  Selection,
  SerialDevice,
  Zone,
} from './types';
import { findZone, newZoneId, zoneNameError } from './zones';

const CONFIG_URL = '/converter-ext/config';
const CHECK_URL = '/converter-ext/config/check';

export { ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, ConverterVersionError };

export default class ConfiguratorStore {
  devices: Device[] = [];
  zones: Zone[] = [];
  raw: unknown[] = [];
  orig: ParsedConfig['orig'] = {};
  selection: Selection = null;
  isOverview = true;
  backendState: BackendState = 'checking';
  adapters: Adapter[] = [];
  serialDevices: Record<string, SerialDevice> = {};
  isLoading = false;
  isSaving = false;
  // Файл с контроллера не загрузился: сохранение затёрло бы его.
  isConfigLoadFailed = false;

  private _savedModel = stable({ devices: [] });
  private _modifiedAt: number | null = null;
  private _savedExtras: Pick<ParsedConfig, 'zones' | 'raw' | 'orig'> = {
    zones: [], raw: [], orig: {},
  };
  private _newCount = 0;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get isDirty() {
    return stable({ devices: this.devices }) !== this._savedModel
      || stable(this.zones) !== stable(this._savedExtras.zones)
      || stable(this.raw) !== stable(this._savedExtras.raw);
  }

  get savedModel(): EditorModel {
    return JSON.parse(this._savedModel);
  }

  get selected() {
    return this.selection ? this.devices.find((device) => device.id === this.selection.id) : undefined;
  }

  // Ключи "device/control" всех привязок модели.
  get usedKeys(): Set<string> {
    const used = new Set<string>();
    this.devices.forEach((device) => device.rows.forEach((row) => {
      Object.values(row.bind).forEach((key) => used.add(key));
    }));
    return used;
  }

  // id карточек, чьё название совпадает с другой карточкой.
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

  get partCount(): number {
    return this.devices.reduce((sum, device) => sum + device.rows.length, 0);
  }

  // Частей во всём конфиге больше, чем примет конвертер.
  get isOverTotalPartLimit(): boolean {
    return this.partCount > MAX_PARTS_TOTAL;
  }

  // id карточек, у которых частей больше, чем примет конвертер.
  get overPartLimit(): Set<string> {
    return new Set(this.devices.filter((device) => device.rows.length > MAX_PARTS).map(({ id }) => id));
  }

  // id карточек без названия, ещё не сохранённых на контроллере.
  get nameless(): Set<string> {
    return new Set(this.devices
      .filter((device) => device.rows.length && device.did === undefined && !deviceName(device))
      .map(({ id }) => id));
  }

  build(live: LiveControls): BuiltConfig {
    return toConfig({ devices: this.devices, zones: this.zones, raw: this.raw }, live, this.orig, this.adapters);
  }

  toJson(config: Config) {
    return `${JSON.stringify(config, null, 2)}\n`;
  }

  async load() {
    this.isLoading = true;
    this.isConfigLoadFailed = false;
    try {
      const status = await fetchStatus();
      const adapters = await fetchAdapters(status);
      const isIncompatible = !!status?.schema_version && status.schema_version !== SCHEMA_VERSION;
      runInAction(() => {
        this.backendState = status ? 'available' : 'unavailable';
        if (isIncompatible) {
          this.backendState = 'incompatible';
        }
        this.adapters = adapters;
      });
      if (isIncompatible) {
        throw new ConverterVersionError(status.schema_version);
      }
      if (!status?.has_config) {
        this._apply(fromConfig(null), null);
        return;
      }
      try {
        if (status.parses === false) {
          throw new ConfigParseError(status.path);
        }
        const response = await fetch(CONFIG_URL, { cache: 'no-store' });
        if (response.status === 422) {
          const answer = await response.json();
          throw answer.code === 'version'
            ? new ConfigVersionError(answer.version, answer.expected, answer.path)
            : new ConfigInvalidError(answer.path, answer.error);
        }
        if (!response.ok) {
          throw new Error(String(response.status));
        }
        this._apply(fromConfig((await response.json()) as Config), status.modified_at ?? null);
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

  // Сохраняет конфиг; confirmOverwrite спрашивают, если файл на контроллере менялся после загрузки.
  async save(live: LiveControls, confirmOverwrite: () => Promise<boolean>): Promise<BuiltConfig | null> {
    if (this.nameConflicts.size) {
      throw new Error('Device names are not unique');
    }
    if (this.nameless.size) {
      throw new Error('A device has no name');
    }
    if (this.isOverTotalPartLimit || this.overPartLimit.size) {
      throw new Error('Too many devices or parts');
    }
    this.isSaving = true;
    try {
      const status = await fetchStatus();
      if (status) {
        const adapters = await fetchAdapters(status);
        runInAction(() => {
          this.adapters = adapters;
        });
      }
      const built = this.build(live);
      if (status?.has_config && status.modified_at !== this._modifiedAt && !(await confirmOverwrite())) {
        return null;
      }
      const response = await fetch(CONFIG_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: this.toJson(built.config),
      });
      if (!response.ok) {
        throw new Error(`${response.status} ${await response.text()}`);
      }
      const { config } = await response.json();
      const saved = await fetchStatus();
      runInAction(() => {
        built.written.forEach(({ device, rows }, index) => {
          const given: ConfigDevice = config.devices[index];
          device.did = given.did;
          device.lastPid = given.last_pid;
          rows.forEach((row, partIndex) => {
            row.pid = given.parts[partIndex].pid;
          });
        });
        this.devices = this.devices.filter((device) => device.rows.length);
        ({ orig: this.orig, raw: this.raw } = fromConfig(config));
        this._modifiedAt = saved?.modified_at ?? null;
        this._savedModel = stable({ devices: this.devices });
        this._savedExtras = clone({ zones: this.zones, raw: this.raw, orig: this.orig });
        this._keepSelection();
      });
      return built;
    } finally {
      runInAction(() => {
        this.isSaving = false;
      });
    }
  }

  // Проверяет конфиг на конвертере без записи; при отказе бросает ошибку с причиной.
  async checkConfig(text: string) {
    const response = await fetch(CHECK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: text,
    });
    if (!response.ok) {
      const answer = await response.json().catch(() => null);
      throw answer?.code === 'version'
        ? new ConfigVersionError(answer.version, answer.expected)
        : new Error(answer?.error ?? String(response.status));
    }
  }

  // Заменяет модель конфигом из файла; на контроллер попадёт только после save().
  importConfig(text: string): number {
    const config = JSON.parse(text) as Config;
    if (!config || !Array.isArray(config.devices)) {
      throw new ConfigFormatError();
    }
    const parsed = fromConfig(config);
    this.devices = parsed.devices;
    this.zones = parsed.zones;
    this.raw = parsed.raw;
    this.orig = parsed.orig;
    this.selection = null;
    this.isConfigLoadFailed = false;
    this._keepSelection();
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
    this.devices = this.savedModel.devices;
    Object.assign(this, clone(this._savedExtras));
    this._keepSelection();
  }

  clearAll() {
    this.devices = [];
    this.selection = null;
  }

  // Занятое название получает суффикс « 2», « 3», ...; единственный канал зовётся как устройство.
  addDevice(name: string, rows: NewDeviceRow[]): Device {
    const taken = new Set(this.devices.map(deviceName));
    let freeName = name;
    for (let index = 2; name.trim() && taken.has(freeName.trim()); index += 1) {
      freeName = `${name.trim()} ${index}`;
    }
    this._newCount += 1;
    const device: Device = {
      id: `new:${this._newCount}`,
      name: freeName,
      zoneId: '',
      adapterSettings: {},
      rows: rows.map((row) => ({ ...row, ...(rows.length === 1 ? { name: '' } : {}) })),
    };
    this.devices.push(device);
    this.selection = { id: device.id };
    this.isOverview = false;
    return this.selected;
  }

  addRows(device: Device, rows: NewDeviceRow[]) {
    device.rows.push(...rows.map((row) => ({ ...row })));
  }

  removeRow(device: Device, row: DeviceRow) {
    device.rows = device.rows.filter((item) => item !== row);
  }

  removeDevice(id: string) {
    this.devices = this.devices.filter((device) => device.id !== id);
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
    device.name = name;
  }

  setZone(device: Device, zoneId: string) {
    device.zoneId = zoneId;
  }

  zoneName(id: string): string {
    return this.zones.find((zone) => zone.id === id)?.name ?? '';
  }

  // id зоны с таким именем; если её нет — создаёт новую; '' для пустого имени.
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

  // Зону держат и нераспознанные записи конфига: без неё их не сохранить.
  isZoneUsed(id: string) {
    return this.devices.some((device) => device.zoneId === id)
      || this.raw.some((entry) => (entry as ConfigDevice)?.zone === id);
  }

  removeZone(id: string) {
    if (!this.isZoneUsed(id)) {
      this.zones = this.zones.filter((zone) => zone.id !== id);
    }
  }

  setAdapters(target: Device, settings: Record<string, boolean>) {
    Object.assign(target.adapterSettings, settings);
  }

  updateRow(row: DeviceRow, patch: Partial<Pick<DeviceRow, 'name' | 'unit'>>) {
    Object.assign(row, patch);
  }

  // Привязка первой роли переходит на role нового типа; роли, которых нет в типе, отбрасываются.
  changeType(row: DeviceRow, type: string, role: RoleId, name: string) {
    const roles = findType(type).roles.map(([item]) => item);
    const [first, ...extra] = findType(row.type).roles.map(([item]) => item).filter((item) => row.bind[item]);
    const bind: DeviceRow['bind'] = first ? { [role]: row.bind[first] } : {};
    extra.filter((item) => item !== role && roles.includes(item)).forEach((item) => {
      bind[item] = row.bind[item];
    });
    row.type = type;
    row.bind = bind;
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
      this.devices = parsed.devices;
      this.zones = parsed.zones;
      this.raw = parsed.raw;
      this.orig = parsed.orig;
      this._modifiedAt = modifiedAt;
      this._savedModel = stable({ devices: parsed.devices });
      this._savedExtras = clone({ zones: parsed.zones, raw: parsed.raw, orig: parsed.orig });
      this._keepSelection();
    });
  }

  private _keepSelection() {
    if (!this.selected) {
      this.selection = this.devices.length ? { id: this.devices[0].id } : null;
    }
  }
}
