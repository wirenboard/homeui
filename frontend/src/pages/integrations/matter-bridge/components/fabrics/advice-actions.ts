import { MatterBridgeAdviceActionKind } from '@/stores/matter-bridge';

const KNOWN_KINDS: string[] = Object.values(MatterBridgeAdviceActionKind);

export const isKnownAdviceAction = (kind: string | undefined): kind is MatterBridgeAdviceActionKind => (
  KNOWN_KINDS.includes(kind)
);
