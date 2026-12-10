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
  /** A request is on its way or the bridge is silent: the buttons wait. */
  isBusy: boolean;
  canChangeCode?: boolean;
}
