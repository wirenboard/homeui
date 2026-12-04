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

/**
 * The store of the page back as new, as far as its public fields go - those of a new store, so a
 * field added to it is reset too. The private ones a test cannot reach: the tests of the store
 * itself take makeStore, and the page always starts with startWatching.
 */
export const resetMatterBridgeStore = () => {
  matterBridgeStore.stopWatching();
  runInAction(() => Object.assign(matterBridgeStore, { ...new MatterBridgeStore() }));
};
