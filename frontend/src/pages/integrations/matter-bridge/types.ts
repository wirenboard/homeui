import type { MatterBridgeEndpoint } from '@/stores/matter-bridge/types';

export type MatterName = Pick<MatterBridgeEndpoint, 'name' | 'name_truncated'>;

export interface PageProblemsOptions {
  isMenuLoaded: boolean;
  isInstalled: boolean;
}
