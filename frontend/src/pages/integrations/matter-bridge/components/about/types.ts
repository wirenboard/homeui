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
  /** Null while the bridge has no node to read: the lines then say "unknown". */
  about?: MatterBridgeAbout | null;
  version: string;
  /** A request to the bridge is on its way: the reset and the new code are not offered beside it. */
  isBusy: boolean;
  /** The bridge would change the code now: it is online and waits for no app. */
  canChangeCode?: boolean;
}
