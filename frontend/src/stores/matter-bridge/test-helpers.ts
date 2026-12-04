import { runInAction } from 'mobx';
import { onTestFinished, vi } from 'vitest';
import { getMatterBridgeStatus } from './api';
import MatterBridgeStore from './matter-bridge-store';
import type { MatterBridgeStatus } from './types';
import { matterBridgeStore } from './index';

// Apart from fixtures.ts: the mock of the transport takes its data from there, and an import of the
// store from that file would load the store before its transport is mocked.
/** A store of one test, stopped when the test ends: a listener left behind would ask in the next one. */
export const makeStore = () => {
  const store = new MatterBridgeStore();
  onTestFinished(() => {
    store.stopWatching();
    vi.useRealTimers();
  });
  return store;
};

/** One poll of the bridge, answered with the given state; the transport is the mock of matter-bridge-api. */
export const poll = (store: MatterBridgeStore, answer: MatterBridgeStatus) => {
  vi.mocked(getMatterBridgeStatus).mockResolvedValueOnce(answer);
  return store.fetch();
};

/** happy-dom has no page lifecycle, so visibility is set by hand, and the page is told. */
export const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};

/** The page's store as new in its public fields, so one added later is reset too; startWatching does the rest. */
export const resetMatterBridgeStore = () => {
  matterBridgeStore.stopWatching();
  runInAction(() => Object.assign(matterBridgeStore, { ...new MatterBridgeStore() }));
};
