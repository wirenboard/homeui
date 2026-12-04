import MatterBridgeStore from './matter-bridge-store';

export * from './api';
export * from './types';
export { POLL_INTERVAL_MS } from './matter-bridge-store';

const matterBridgeStore = new MatterBridgeStore();

export {
  MatterBridgeStore, matterBridgeStore
};
