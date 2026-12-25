import { type Option } from '@wirenboard/ui-kit';

export interface AddPortModalProps {
  isOpened: boolean;
  portOptions: Option<string>[];
  onClose: () => void;
  onSave: (_port: string) => void;
}
