export type RoleId =
  | 'on_off'
  | 'brightness'
  | 'color_temperature'
  | 'color'
  | 'position'
  | 'temperature'
  | 'humidity'
  | 'co2'
  | 'illuminance'
  | 'leak'
  | 'contact'
  | 'motion'
  | 'occupancy'
  | 'smoke'
  | 'power'
  | 'energy'
  | 'press'
  | 'battery'
  | 'setting'
  | 'number';

export interface RoleDef {
  rw?: boolean;
  bool?: boolean;
  scale?: boolean;
  // оператор задаёт единицы, они пишутся в сервис
  unit?: boolean;
}

export type TypeCategory = 'control' | 'sensors' | 'energy';

export interface DeviceTypeDef {
  id: string;
  category: TypeCategory;
  // [роль, обязательна]
  roles: [RoleId, boolean][];
  // не предлагать при добавлении устройства
  hidden?: boolean;
}

export type ChannelClass =
  | 'bin_rw'
  | 'bin_r'
  | 'level'
  | 'temp'
  | 'hum'
  | 'co2'
  | 'lux'
  | 'power'
  | 'energy'
  | 'press'
  | 'battery'
  | 'setting'
  | 'number'
  | 'color'
  | 'none';

export interface ChannelClassDef {
  fits: RoleId[];
  types: string[];
  // отмечать канал при добавлении устройства
  preset: boolean;
}

export interface ControlMeta {
  id?: string;
  type?: string;
  units?: string;
  readonly?: boolean;
  valueType?: string;
  isEnum?: boolean;
  enumKeys?: string[];
  min?: number;
  max?: number;
  step?: number;
}

export interface Classification {
  cls: ChannelClass;
  why?: string;
  units?: string;
}

export interface LiveControls {
  meta: (_deviceId: string, _controlId: string) => ControlMeta | null;
}

export interface Range {
  min: number;
  max: number;
  step: number;
}

export type TransformSpec =
  | { type: 'boolean' }
  | { type: 'rgb_hs' }
  | { type: 'scale'; from: { min: number; max: number }; to: { min: number; max: number } };

export interface ConfigBinding {
  state: string;
  command?: string;
  transform?: TransformSpec;
}

export interface ConfigProperty {
  role: string;
  unit?: string;
  range?: Range;
  binding: ConfigBinding;
}

export interface ConfigPart {
  // у новой части в теле сохранения нет: номер выдаёт конвертер
  pid?: number;
  type: string;
  // только своё имя, отличное от имени устройства
  name?: string;
  properties: ConfigProperty[];
}

export interface ConfigDevice {
  // у нового устройства в теле сохранения нет: номер выдаёт конвертер
  did?: string;
  name?: string;
  zone?: string;
  adapter_settings?: Record<string, boolean>;
  // наибольший выданный pid; пишет конвертер
  last_pid?: number;
  parts: ConfigPart[];
}

// Зона: id — UUID v4, на него ссылается zone устройств; имя меняется, id — никогда.
export interface Zone {
  id: string;
  name: string;
}

export type ZoneNameError = 'empty' | 'taken';

export interface Config {
  schema_version: string;
  zones: Zone[];
  devices: ConfigDevice[];
}

// Строка устройства — часть конфига; bind — роль → "device/control".
export interface DeviceRow {
  // номер части в устройстве; у части, ещё не сохранённой на контроллере, его нет
  pid?: number;
  name: string;
  type: string;
  // единицы числового датчика или настройки
  unit?: string;
  bind: Partial<Record<RoleId, string>>;
}

// Строка при добавлении: pid выдаёт конвертер при сохранении.
export type NewDeviceRow = Omit<DeviceRow, 'pid'>;

// Устройство конфига; у ещё не сохранённого на контроллере нет did.
export interface Device {
  id: string;
  did?: string;
  name: string;
  // id зоны или ''
  zoneId: string;
  // adapter_settings из файла со всеми ключами, и адаптеров, которых нет в реестре; нет ключа — default адаптера
  adapterSettings: Record<string, boolean>;
  lastPid?: number;
  rows: DeviceRow[];
}

// Канал рецепта: роль → имя контрола устройства; {n} — номер канала, {pair} — номер пары каналов.
export interface WbRecipeChannel {
  type: string;
  bind: Partial<Record<RoleId, string>>;
  // условие шаблона wb-mqtt-serial над параметрами устройства; без него канал берётся всегда
  condition?: string;
  // контрол, при наличии которого канал не нужен
  unless?: string;
  // тип, который предлагается по умолчанию, когда у канала есть выбор
  suggest?: string;
}

// Устройство из конфига wb-mqtt-serial: тип шаблона и параметры, от которых зависит режим.
export interface SerialDevice {
  deviceType: string;
  params: Record<string, unknown>;
}

export interface WbRecipe {
  // идентификатор устройства без адреса → тип шаблона, например wb-msw-v4 → WB-MSW v.4
  models: Record<string, string>;
  // число одинаковых каналов; без него набор берётся один раз
  repeat?: number;
  // число каналов у моделей, где оно меньше repeat; нужно только для показа
  counts?: Record<string, number>;
  channels: WbRecipeChannel[];
  // контрол, по которому видно, что часть устройства в режиме, который рецепт не берёт
  skipped?: string;
  // каналы называются как их контролы, а не по роли
  controlNames?: boolean;
  // каналы идут группами в порядке рецепта, а не по номерам
  byChannel?: boolean;
  // прибор с независимыми выходами: отдельное устройство на каждый канал или на каждый номер
  split?: 'row' | 'index';
}

// Модель с рецептом для показа: типы каналов и сколько раз набор повторяется.
export interface RecipeModel {
  title: string;
  types: string[];
  count: number;
}

export type RecipeFit = (_controlId: string, _role: RoleId) => boolean;

// Строка по рецепту; index — номер канала у повторяющихся, иначе null.
export interface RecipeRow {
  row: NewDeviceRow;
  index: number | null;
  // имя канала берётся от контрола
  byControl?: boolean;
  // тип, который стоит предложить вместо основного
  suggest?: string;
}

export interface OrigBinding {
  binding: ConfigBinding;
  range?: Range;
  unit?: string;
}

export interface EditorModel {
  devices: Device[];
}

export interface ParsedConfig extends EditorModel {
  zones: Zone[];
  raw: unknown[];
  // по ключу origKey(did, pid)
  orig: Record<string, Partial<Record<RoleId, OrigBinding>>>;
}

export interface Draft {
  name: string;
  role: RoleId;
}

export interface BuiltConfig {
  config: Config;
  drafts: Draft[];
  // устройства и строки в порядке devices и parts конфига, без нераспознанных записей
  written: { device: Device; rows: DeviceRow[] }[];
}

export type Selection = { id: string } | null;

export type BackendState = 'checking' | 'available' | 'unavailable' | 'incompatible';

// Файл реестра адаптеров из /converter-ext/adapters и работает ли служба адаптера.
export interface Adapter {
  id: string;
  title?: { ru?: string; en?: string };
  package?: string;
  service?: string;
  url?: string;
  // передавать ли устройство без ключа адаптера в adapter_settings
  default?: boolean;
  // только в /status старого конвертера, где реестр лежал вместе с признаком установки
  installed?: boolean;
  active?: boolean;
}

export interface BackendStatus {
  has_config?: boolean;
  parses?: boolean;
  path?: string;
  modified_at?: number;
  device_count?: number;
  schema_version?: string;
  adapters?: Adapter[];
}
