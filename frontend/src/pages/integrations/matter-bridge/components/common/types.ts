import type { ReactNode } from 'react';
import type { MatterBridgeOutcome } from '@/stores/matter-bridge';

export interface StatusLineProps {
  status: MatterBridgeOutcome;
  children: ReactNode;
}

export interface NamedLineProps {
  status: MatterBridgeOutcome;
  name: string;
  /** The first line of a block goes without its name. */
  isFirst?: boolean;
  /** Said after the name and a dash, in place of a value. */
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
  /** The first line of the copy, where nothing else says whose details these are. */
  title: string;
  children: ReactNode;
  footer?: ReactNode;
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

export interface DetailsFactsProps {
  /** A name, what stands beside it, and - where the row is a check - how it came out. */
  rows: ReadonlyArray<readonly [ReactNode, ReactNode, MatterBridgeOutcome?]>;
}

export interface DialogErrorProps {
  children: ReactNode;
}
