import type { ReactNode } from 'react';
import type {
  MatterBridgeAction, MatterBridgeAdvice, MatterBridgeFabric, MatterBridgeFabricController, MatterBridgePairing,
  MatterBridgePart,
} from '@/stores/matter-bridge';

export interface FabricDetailsProps {
  fabric: MatterBridgeFabric;
  parts?: MatterBridgePart[];
  now: number;
  isChecking: boolean;
  /** Why the last check of this fabric was refused, in words. */
  checkRefusal?: string | null;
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

export interface FabricPartsProps extends FabricProps {
  onAdviceAction?: (_advice: MatterBridgeAdvice) => void;
}

export interface FabricLinesProps extends FabricPartsProps {
  now: number;
}

export interface FabricLineAdviceProps extends FabricPartsProps {
  line: string;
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
  /** Its refusal said in the dialog, which then stays; a refusal elsewhere is said where it happened. */
  refusedInDialog: Exclude<MatterBridgeAction, 'check'>;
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
  /** The fabrics being checked, by index. */
  checking?: number[];
  /** Why the last check of a fabric was refused, in words, by its index. */
  checkRefusals?: Partial<Record<number, string>>;
  isBridgeOffline?: boolean;
  onCheck: (_fabric: MatterBridgeFabric) => void;
}

export interface PairingWindowProps {
  pairing: MatterBridgePairing | null;
  hasNoFabrics: boolean;
  exposedCount: number;
  configuredCount: number;
  skippedCount?: number;
  /** The controller's clock minus the browser's: the countdown runs on the controller's. */
  clockOffset: number;
  openerName?: string | null;
  isAskingBridge: boolean;
  isOpening?: boolean;
  /** Why pairing or cancelling it was refused, in words. */
  refusal?: string | null;
  hasExpired: boolean;
  isBridgeOffline: boolean;
  onAdd: () => void;
  onClose: () => void;
}

export interface CountdownProps {
  closesAt: number;
  clockOffset: number;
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
