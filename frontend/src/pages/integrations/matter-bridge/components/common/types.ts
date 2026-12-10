import type { ReactNode } from 'react';
import type { MatterBridgeAction, MatterBridgeOutcome } from '@/stores/matter-bridge';

export interface StatusLineProps {
  status: MatterBridgeOutcome;
  children: ReactNode;
}

export interface NamedLineProps {
  status: MatterBridgeOutcome;
  name: string;
  isNameHidden?: boolean;
  reason?: string;
  children?: ReactNode;
}

export interface ProblemLinesProps {
  head: string;
  /** A <link>part</link> of it leads to `to`. */
  todo: string;
  /** Absent for a problem whose remedy is not on a page. */
  to?: string;
}

export interface DetailsProps {
  copyTitle: string;
  children: ReactNode;
}

export interface DetailsToggleProps {
  isOpened: boolean;
  label: string;
  onToggle: () => void;
}

export interface DetailsSectionProps {
  title: string;
  children: ReactNode;
}

export type DetailsFact = readonly [name: ReactNode, value: ReactNode, outcome?: MatterBridgeOutcome];

export interface DetailsFactsProps {
  rows: ReadonlyArray<DetailsFact>;
}

export interface CopiedStatusProps {
  isCopied: boolean;
}

export interface DialogRefusalProps {
  /** A check is refused for its fabric, in its details: no dialog says it. */
  action: Exclude<MatterBridgeAction, 'check'>;
}
