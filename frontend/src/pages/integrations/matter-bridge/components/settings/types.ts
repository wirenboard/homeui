import type { ReactNode } from 'react';
import type { SwitchProps } from '@/components/switch/types';
import type {
  MatterBridgeDeviceStructure, MatterBridgeSettingLock, MatterBridgeSettings, MatterBridgeStatus,
} from '@/stores/matter-bridge';

export interface SettingSwitchProps extends Pick<SwitchProps, 'value' | 'isDisabled' | 'onChange'> {
  label: string;
  hint: ReactNode;
}

export interface DeviceStructureChoiceProps {
  /** Absent from a bridge older than the page. */
  structure?: MatterBridgeDeviceStructure;
  /** Why the bridge would not change it this second. */
  lock?: MatterBridgeSettingLock;
  isHeld: boolean;
  onChange: (_structure: MatterBridgeDeviceStructure) => void;
}

export interface NewCodeDialogProps {
  isOpened: boolean;
  onClose: () => void;
}

export interface SettingsCardProps {
  /** As the bridge holds them. */
  settings: MatterBridgeSettings;
  /** Asked of the bridge and not answered yet: shown in place of what it holds, and not to be clicked again. */
  saving?: Partial<MatterBridgeSettings>;
  hasSettingsFailed: boolean;
  onChange: (_settings: Partial<MatterBridgeSettings>) => void;
  /** The settings the bridge would not change this second, and why; a bridge older than the page says none. */
  locked?: MatterBridgeStatus['settings_locked'];
  /** False while a fabric is being added: the bridge will not change the code then. */
  canChangeCode?: boolean;
  isBridgeOffline?: boolean;
  isCodeBusy?: boolean;
}
