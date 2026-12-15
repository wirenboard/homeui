import type { MatterBridgeEndpoint } from '@/stores/matter-bridge/types';

/** The name apps get for a part or a device, when it is the name from the config; null when the page names it itself. */
export type MatterName = Pick<MatterBridgeEndpoint, 'name' | 'name_truncated'>;

export interface PageProblemsOptions {
  isMenuLoaded: boolean;
  isInstalled: boolean;
}
