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

export interface ProblemList {
  head: string;
  items: string[];
}

export interface ProblemLinesProps {
  head: string;
  todo: string;
  to?: string;
  list?: ProblemList;
  advice?: string;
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
  rows: readonly DetailsFact[];
}

export interface CopiedStatusProps {
  isCopied: boolean;
}

export interface DialogRefusalProps {
  action: Exclude<MatterBridgeAction, 'check'>;
}
