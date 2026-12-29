import { type ArrayStore, type FormStore } from '@/components/json-editor/forms';
import { type RegisterType, type RegisterTypeSelection } from '@/pages/settings/configs/mbgate/stores/types';

export interface RegistersFormProps {
  store: FormStore;
  checkAllConfigured: () => boolean;
  onAdd: (_registerType: RegisterTypeSelection) => void;
}

export interface RegisterEntry {
  type: RegisterType;
  topic: string;
  item: FormStore;
  registers: ArrayStore;
}

export interface RegisterRowProps {
  entry: RegisterEntry;
  isMobile: boolean;
  onEdit: () => void;
}

export interface RegisterDrawerProps {
  entry: RegisterEntry;
  onClose: () => void;
}
