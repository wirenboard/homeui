import type { ReactNode } from 'react';
import type {
  MatterBridgeAdvice, MatterBridgeFabric, MatterBridgeFabricController, MatterBridgePairing, MatterBridgePart,
} from '@/stores/matter-bridge';

export interface FabricDetailsProps {
  fabric: MatterBridgeFabric;
  parts?: MatterBridgePart[];
  now: number;
  isChecking: boolean;
  hasCheckFailed: boolean;
  isBridgeOffline?: boolean;
  onCheck: () => void;
}

export enum FabricMenuAction {
  SetLocalFabricLabel = 'set-local-fabric-label',
  Unpair = 'unpair',
}

export interface FabricMenuProps {
  label: string;
  onChoose: (_action: FabricMenuAction) => void;
}

export interface FabricProps {
  fabric: MatterBridgeFabric;
}

export interface FabricLinesProps extends FabricProps {
  now: number;
  onAdviceAction?: (_advice: MatterBridgeAdvice) => void;
}

export interface FabricAdviceProps {
  advice: MatterBridgeAdvice[];
  onAdviceAction?: (_advice: MatterBridgeAdvice) => void;
}

export interface AdviceToConfirm {
  fabric: MatterBridgeFabric;
  advice: MatterBridgeAdvice;
}

export interface AdviceAction {
  run: (_fabric: MatterBridgeFabric) => Promise<boolean>;
  /** The failure is said in the dialog, which then stays; any other is said where it happened. */
  hasFailedHere: () => boolean;
  failureKey: string;
}

export interface UnpairDialogProps {
  /** A snapshot taken when the menu was used, as for the label. */
  fabric: MatterBridgeFabric | null;
  onClose: () => void;
}

export interface AdviceDialogProps {
  adviceToConfirm: AdviceToConfirm | null;
  onClose: () => void;
}

export interface FabricControllerProps {
  controller: MatterBridgeFabricController;
  parts?: MatterBridgePart[];
  /** When the fabric was paired, for the controller it was paired from. */
  pairedAt?: number;
  now: number;
}

export interface FabricsCardProps {
  fabrics: MatterBridgeFabric[];
  /** The way to add a fabric. */
  children: ReactNode;
  parts?: MatterBridgePart[];
  fabricsSince?: number | null;
  /** By the clock of the controller. */
  now: number;
  checkingIndex?: number | null;
  failedCheckIndex?: number | null;
  isBridgeOffline?: boolean;
  onCheck: (_fabric: MatterBridgeFabric) => void;
}

export interface PairingWindowProps {
  pairing: MatterBridgePairing | null;
  /** No fabric is paired yet: the closed window is then an invitation and not a remark. */
  isEmpty: boolean;
  exposedCount: number;
  configuredCount: number;
  skippedCount?: number;
  /** What is left of an open window, as the text to show. */
  left: string;
  /** The app that opened the window over Matter, as the page names it; null when it is ours or unknown. */
  appName?: string | null;
  /** A request about the window or the code is on its way. */
  isChanging: boolean;
  isOpening?: boolean;
  hasFailed: boolean;
  hasExpired: boolean;
  isBridgeOffline: boolean;
  onAdd: () => void;
  onClose: () => void;
}

export interface FabricLabelDialogProps {
  /** A snapshot taken when the menu was used, so a poll of the store cannot change it mid-edit. */
  fabric: MatterBridgeFabric | null;
  onClose: () => void;
}

export interface CopyFieldProps {
  label: string;
  text: string;
  /** Put in the clipboard: the apps expect the manual code without the grouping dashes. */
  value: string;
}
