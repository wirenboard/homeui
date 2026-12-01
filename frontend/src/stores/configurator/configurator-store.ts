import { makeAutoObservable, runInAction } from 'mobx';
import { findType, hasUnit } from './catalog';
import { clone, fromConfig, moduleName, SCHEMA_VERSION, stable, toConfig } from './model';
import { loadSerialDevices } from './serial-devices';
import type {
  Adapter,
  BackendState,
  BackendStatus,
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
} from './types';

const STATUS_URL = '/converter-ext/status';
const CONFIG_URL = '/converter-ext/config';
const CHECK_URL = '/converter-ext/config/check';
const ADAPTERS_URL = '/converter-ext/adapters';

export class ConfigParseError extends Error {
  constructor(public path: string) {
    super(path);
  }
}

export class ConfigFormatError extends Error {}

export class ConfigVersionError extends Error {
  constructor(public version: string, public expected: string, public path?: string) {
    super(`${version} != ${expected}`);
  }
}

export class ConverterVersionError extends Error {
  constructor(public expected: string) {
    super(`${SCHEMA_VERSION} != ${expected}`);
  }
}

export class ConfigInvalidError extends Error {
  constructor(public path: string, public reason: string) {
    super(reason);
  }
}

export default class ConfiguratorStore {
  devices: Device[] = [];
  raw: unknown[] = [];
  orig: ParsedConfig['orig'] = {};
  mixed: Record<string, boolean> = {};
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
  private _savedExtras: Pick<ParsedConfig, 'raw' | 'orig' | 'mixed'> = { raw: [], orig: {}, mixed: {} };
  private _newCount = 0;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get isDirty() {
    return stable({ devices: this.devices }) !== this._savedModel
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

  // id карточек, чьё название в module совпадает с другой карточкой.
  get nameConflicts(): Set<string> {
    const byName = new Map<string, string[]>();
    this.devices.forEach((device) => {
      const name = moduleName(device);
      if (name) {
        byName.set(name, [...(byName.get(name) ?? []), device.id]);
      }
    });
    return new Set(Array.from(byName.values()).filter((ids) => ids.length > 1).flat());
  }

  // id карточек без названия, чей первый канал ещё не сохранён: им нечего писать в module.
  get nameless(): Set<string> {
    return new Set(this.devices.filter((device) => device.rows.length && !moduleName(device)).map(({ id }) => id));
  }

  build(live: LiveControls): BuiltConfig {
    return toConfig({ devices: this.devices, raw: this.raw }, live, this.orig);
  }

  toJson(config: Config) {
    return `${JSON.stringify(config, null, 2)}\n`;
  }

  async load() {
    this.isLoading = true;
    this.isConfigLoadFailed = false;
    try {
      const status = await this._fetchStatus();
      const adapters = await this._fetchAdapters(status);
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
    const built = this.build(live);
    this.isSaving = true;
    try {
      const status = await this._fetchStatus();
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
      const saved = await this._fetchStatus();
      runInAction(() => {
        const given = config.devices.filter((_device: ConfigDevice, index: number) => (
          built.config.devices[index].did === undefined
        ));
        built.added.forEach((row, index) => {
          row.did = given[index].did;
        });
        this.devices = this.devices.filter((device) => device.rows.length);
        ({ orig: this.orig, raw: this.raw } = fromConfig(config));
        this.mixed = {};
        this._modifiedAt = saved?.modified_at ?? null;
        this._savedModel = stable({ devices: this.devices });
        this._savedExtras = clone({ raw: this.raw, orig: this.orig, mixed: this.mixed });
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
    this.raw = parsed.raw;
    this.orig = parsed.orig;
    this.mixed = parsed.mixed;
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
    const taken = new Set(this.devices.map(moduleName));
    let freeName = name;
    for (let index = 2; name.trim() && taken.has(freeName.trim()); index += 1) {
      freeName = `${name.trim()} ${index}`;
    }
    this._newCount += 1;
    const device: Device = {
      id: `new:${this._newCount}`,
      name: freeName,
      group: '',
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
    this.isOverview = true;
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

  setGroup(device: Device, group: string) {
    device.group = group;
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

  // Реестр адаптеров с признаком работы службы; у старого конвертера его нет, реестр берётся из /status.
  private async _fetchAdapters(status: BackendStatus | null): Promise<Adapter[]> {
    try {
      const response = await fetch(ADAPTERS_URL, { cache: 'no-store' });
      const adapters = response.ok ? await response.json() : null;
      if (Array.isArray(adapters)) {
        const active = new Map((status?.adapters ?? []).map((adapter) => [adapter.id, adapter.active]));
        return adapters.map((adapter: Adapter) => ({ ...adapter, active: active.get(adapter.id) }));
      }
    } catch {
      // Ответ не JSON: дальше реестр из /status.
    }
    return (status?.adapters ?? []).filter((adapter) => adapter.installed !== false);
  }

  private async _fetchStatus(): Promise<BackendStatus | null> {
    try {
      const response = await fetch(STATUS_URL, { cache: 'no-store' });
      const status = response.ok ? await response.json() : null;
      return typeof status?.has_config === 'boolean' ? status : null;
    } catch {
      return null;
    }
  }

  private _apply(parsed: ParsedConfig, modifiedAt: number | null) {
    runInAction(() => {
      this.devices = parsed.devices;
      this.raw = parsed.raw;
      this.orig = parsed.orig;
      this.mixed = parsed.mixed;
      this._modifiedAt = modifiedAt;
      this._savedModel = stable({ devices: parsed.devices });
      this._savedExtras = clone({ raw: parsed.raw, orig: parsed.orig, mixed: parsed.mixed });
      this._keepSelection();
    });
  }

  private _keepSelection() {
    if (!this.selected) {
      this.selection = this.devices.length ? { id: this.devices[0].id } : null;
    }
  }
}
