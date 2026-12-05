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
}
