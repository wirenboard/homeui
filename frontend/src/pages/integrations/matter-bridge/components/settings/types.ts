import { type SwitchProps } from '@wirenboard/ui-kit';
import type { ReactNode } from 'react';
import type { MatterBridgeSettings, MatterBridgeStatus } from '@/stores/matter-bridge';

export interface SettingSwitchProps extends Pick<SwitchProps, 'value' | 'isDisabled' | 'onChange'> {
  label: string;
  hint: ReactNode;
}

export interface SettingsCardProps {
  settings: MatterBridgeSettings;
  saving?: Partial<MatterBridgeSettings>;
  refusal?: string | null;
  onChange: (_settings: Partial<MatterBridgeSettings>) => void;
  locked: MatterBridgeStatus['settings_locked'];
}
