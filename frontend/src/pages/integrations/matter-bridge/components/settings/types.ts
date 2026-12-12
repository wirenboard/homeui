import type { ReactNode } from 'react';
import type { SwitchProps } from '@/components/switch/types';
import type {
  MatterBridgeDeviceStructure, MatterBridgeSettingLockReason, MatterBridgeSettings, MatterBridgeStatus,
} from '@/stores/matter-bridge';

export interface SettingSwitchProps extends Pick<SwitchProps, 'value' | 'isDisabled' | 'onChange'> {
  label: string;
  hint: ReactNode;
}

export interface DeviceStructureChoiceProps {
  structure: MatterBridgeDeviceStructure;
  lock?: MatterBridgeSettingLockReason;
  isHeld: boolean;
  onChange: (_structure: MatterBridgeDeviceStructure) => void;
}

export interface SettingsCardProps {
  settings: MatterBridgeSettings;
  saving?: Partial<MatterBridgeSettings>;
  /** Why the last change was refused, in words. */
  refusal?: string | null;
  onChange: (_settings: Partial<MatterBridgeSettings>) => void;
  locked: MatterBridgeStatus['settings_locked'];
}
