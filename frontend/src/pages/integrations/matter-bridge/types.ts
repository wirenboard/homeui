import type { MatterBridgeEndpoint } from '@/stores/matter-bridge/types';
import type { ProblemLinesProps } from './components/common';

export type MatterName = Pick<MatterBridgeEndpoint, 'name' | 'name_truncated'>;

export type ProblemExtras = Pick<ProblemLinesProps, 'list' | 'after'>;

export interface PageProblemsOptions {
  isMenuLoaded: boolean;
  isInstalled: boolean;
}
