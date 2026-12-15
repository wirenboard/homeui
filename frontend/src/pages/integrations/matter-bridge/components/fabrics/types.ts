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
  children: ReactNode;
  parts?: MatterBridgePart[];
  fabricsSince?: number | null;
  now: number;
  checking?: number[];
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
  clockOffset: number;
  openerName?: string | null;
  isAskingBridge: boolean;
  isOpening?: boolean;
  refusal?: string | null;
  hasExpired: boolean;
  isBridgeOffline: boolean;
  hasMatterTypeChoice?: boolean;
  onAdd: () => void;
  onClose: () => void;
}

export interface CountdownProps {
  closesAt: number;
  clockOffset: number;
}

export interface FabricLabelDialogProps {
  fabric: MatterBridgeFabric | null;
  onClose: () => void;
}

export interface CopyFieldProps {
  label: string;
  shownText: string;
  copiedValue: string;
}
