import type { MatterBridgeAbout } from '@/stores/matter-bridge';

export interface AboutCardProps {
  /** Null while the bridge has no node to read: the lines then say "unknown". */
  about?: MatterBridgeAbout | null;
  version: string;
  /** A request to the bridge is on its way: the reset is not offered beside it. */
  isBusy: boolean;
}
