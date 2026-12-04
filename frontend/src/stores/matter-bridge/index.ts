import MatterBridgeStore from './matter-bridge-store';

export * from './api';
export * from './types';

const matterBridgeStore = new MatterBridgeStore();

export {
  MatterBridgeStore, matterBridgeStore
};
