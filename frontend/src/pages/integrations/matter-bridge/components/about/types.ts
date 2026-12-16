import type { MatterBridgeAbout } from '@/stores/matter-bridge';

export interface ResetDialogProps {
  isOpened: boolean;
  onClose: () => void;
}

export interface NewCodeDialogProps {
  isOpened: boolean;
  onClose: () => void;
}

export interface AboutCardProps {
  about?: MatterBridgeAbout | null;
  version: string;
  isBusy: boolean;
  canChangeCode?: boolean;
}
