import { MatterBridgeAdviceActionKind, matterBridgeStore } from '@/stores/matter-bridge';
import type { AdviceAction } from './types';

const ADVICE_ACTIONS: Record<MatterBridgeAdviceActionKind, AdviceAction> = {
  // A window that failed to open is said at its button, not here.
  [MatterBridgeAdviceActionKind.Reconnect]: {
    run: (fabric) => matterBridgeStore.reconnect(fabric.index),
    hasFailedHere: () => matterBridgeStore.hasUnpairFailed,
    failureKey: 'matter-bridge.labels.unpair-failed',
  },
};

// What the page can do for an advice of the bridge; an action of a newer bridge has no entry and stays words.
// The kind comes from the bridge: own keys only, or "constructor" would find a function of Object.
export const adviceActionOf = (kind: string): AdviceAction | undefined => (
  Object.hasOwn(ADVICE_ACTIONS, kind) ? ADVICE_ACTIONS[kind as MatterBridgeAdviceActionKind] : undefined
);
