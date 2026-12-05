import { MatterBridgeAdviceActionKind } from '@/stores/matter-bridge';

const KNOWN_KINDS: string[] = Object.values(MatterBridgeAdviceActionKind);

// Whether this page can do an action the bridge advises; an action of a newer bridge stays words.
// A list and not a lookup in an object: "constructor" would be found on the prototype of one.
export const isKnownAdviceAction = (kind: string | undefined): kind is MatterBridgeAdviceActionKind => (
  KNOWN_KINDS.includes(kind)
);
