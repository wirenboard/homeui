import { runInAction } from 'mobx';
import { onTestFinished, vi } from 'vitest';
import { getMatterBridgeStatus } from './api';
import MatterBridgeStore from './matter-bridge-store';
import type { MatterBridgeStatus } from './types';
import { matterBridgeStore } from './index';

// Apart from fixtures.ts: the store imported there would load before its transport is mocked.
export const makeStore = () => {
  const store = new MatterBridgeStore();
  onTestFinished(() => {
    store.stopWatching();
    vi.useRealTimers();
  });
  return store;
};

export const poll = (store: MatterBridgeStore, answer: MatterBridgeStatus) => {
  vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(answer);
  return store.fetch();
};

export const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

export const resetMatterBridgeStore = () => {
  matterBridgeStore.stopWatching();
  runInAction(() => Object.assign(matterBridgeStore, { ...new MatterBridgeStore() }));
};
