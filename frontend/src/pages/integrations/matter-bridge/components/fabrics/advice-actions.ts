import { MatterBridgeAdviceActionKind } from '@/stores/matter-bridge';

const KNOWN_KINDS: string[] = Object.values(MatterBridgeAdviceActionKind);

// A list, not an object: "constructor" is on every object's prototype.
export const isKnownAdviceAction = (kind: string | undefined): kind is MatterBridgeAdviceActionKind => (
  KNOWN_KINDS.includes(kind)
);
