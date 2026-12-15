import type { Option } from '@/components/dropdown';
import type { Device, NewDeviceRow, RoleId } from '@/stores/device-configurator';

export interface PageStatus {
  variant: 'success' | 'warn' | 'danger' | 'info';
  text: string;
}

export interface TypeChoiceProps {
  types: string[];
  value: string;
  ariaLabel: string;
  onChange: (_typeId: string) => void;
}

export interface ConnectorSwitchesProps {
  target: Device;
}

export interface TypeTilesProps {
  onPick: (_typeId: string) => void;
}

export type ControlSize = 'small' | 'default';

export type AddMenuAction = 'empty' | 'controller';

export interface AddMenuProps {
  size: ControlSize;
  onAddEmpty: () => void;
  onAddFromController: () => void;
}

export interface DiscardButtonProps {
  size: ControlSize;
  onDiscard: () => void;
}

export interface ConfigFileMenuProps {
  size: ControlSize;
  exportTitle?: string;
  isExportDisabled: boolean;
  isClearDisabled: boolean;
  onImport: () => void;
  onExport: () => void;
  onClear: () => void;
}

export interface DeviceListProps {
  query?: string;
  // without it there is no "All devices" item
  onOverview?: () => void;
  onSelect: () => void;
}

export interface DevicePanelProps {
  item: Device;
  isJustAdded?: boolean;
  onAddRows: () => void;
}

export interface AddDialogProps {
  isOpened: boolean;
  onClose: () => void;
  // card that receives the rows; a new one is created without it
  target?: Device;
  isEmpty?: boolean;
  onAdded?: (_device: Device) => void;
}

// Channel picked in the add dialog; type '' means not chosen yet.
export interface PickedChannel {
  checked: boolean;
  type: string;
}

export interface UnsupportedChannel {
  id: string;
  name: string;
  reason: string;
}

export interface UnsupportedChannelsProps {
  items: UnsupportedChannel[];
}

export interface NameLengthProps {
  name: string;
  isCounterShown?: boolean;
}

export interface ImportFile {
  name: string;
  text: string;
}

export interface UnitFieldProps {
  value: string;
  onChange: (_unit: string) => void;
}

export interface ControllerUnit {
  key: string;
  name: string;
  rows: NewDeviceRow[];
  choices: string[];
  suggest?: string;
}

export interface DevicesDialogProps {
  isOpened: boolean;
  onClose: () => void;
  onAdded: () => void;
  onCompose: () => void;
}

export interface BoundChannel {
  role: RoleId;
  name: string;
  value: string;
  topic: string;
}

// Row channel overrides: role -> channel key, null clears the role.
export type RoleBinds = Partial<Record<RoleId, string | null>>;

export interface DeviceFoldProps {
  title: string;
  types: string[];
  picked: number;
  isFolded: boolean;
  onToggle: () => void;
}

export interface RoleSelectProps {
  role: RoleId;
  isRequired: boolean;
  options: Option<string>[];
  value?: string;
  onChange: (_key: string | null) => void;
}

export interface DropdownFieldProps {
  title: string;
  options: Option<string>[];
  value: string;
  placeholder: string;
  onChange: (_option: Option<string>) => void;
}

export interface UnitRolesProps {
  rows: NewDeviceRow[];
  deviceId: string;
  onBind: (_at: number, _role: RoleId, _key: string | null) => void;
}

export type OverviewColumn = 'name' | 'zone' | 'channels' | `connector:${string}`;

export interface OverviewProps {
  query?: string;
  onSelect: (_deviceId: string) => void;
}

export interface ZoneFieldProps {
  value: string;
  onChange: (_zone: string) => void;
}

export interface IncompleteChannel {
  device: Device;
  name: string;
  role: RoleId;
}
