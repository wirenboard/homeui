import type { ReactNode } from 'react';
import type { SwitchProps } from '@/components/switch/types';
import type { MatterBridgeSettings } from '@/stores/matter-bridge';

export interface SettingSwitchProps extends Pick<SwitchProps, 'value' | 'isDisabled' | 'onChange'> {
  label: string;
  hint: ReactNode;
}

export interface NewCodeDialogProps {
  isOpened: boolean;
  onClose: () => void;
}

export interface PartsApartDialogProps {
  /** The value asked for; null while the dialog is closed. */
  wanted: boolean | null;
  /** The devices that become other devices to the apps, as the bridge counts them. */
  devices: number;
  onClose: () => void;
}

/** Why the form of the devices cannot be switched now: the bridge refuses it then. */
export type FormLock = 'pairing' | 'offline';

export interface SettingsCardProps {
  /** As the bridge holds them: the switch shows this and not what was clicked. */
  settings: MatterBridgeSettings;
  isSaving: boolean;
  hasSettingsFailed: boolean;
  onChange: (_settings: Partial<MatterBridgeSettings>) => void;
  fixed: string[];
  /** False while a fabric is being added: the bridge will not change the code then. */
  canChangeCode?: boolean;
  isBridgeOffline?: boolean;
  isCodeBusy?: boolean;
  /** The devices with a part in Matter, said in the dialog of parts_apart. */
  exposedDevices?: number;
  formLock?: FormLock | null;
}
