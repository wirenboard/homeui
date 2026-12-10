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
  /** The dialog then stays; a failure elsewhere is said where it happened. */
  hasFailedInDialog: () => boolean;
  failureKey: string;
}

export interface UnpairDialogProps {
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
  fabricPairedAt?: number;
  now: number;
}

export interface FabricsCardProps {
  fabrics: MatterBridgeFabric[];
  /** The way to add a fabric. */
  children: ReactNode;
  parts?: MatterBridgePart[];
  fabricsSince?: number | null;
  now: number;
  checkingIndex?: number | null;
  failedCheckIndex?: number | null;
  isBridgeOffline?: boolean;
  onCheck: (_fabric: MatterBridgeFabric) => void;
}

export interface PairingWindowProps {
  pairing: MatterBridgePairing | null;
  hasNoFabrics: boolean;
  exposedCount: number;
  configuredCount: number;
  skippedCount?: number;
  timeLeftText: string;
  openerName?: string | null;
  isAskingBridge: boolean;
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
  shownText: string;
  copiedValue: string;
}
