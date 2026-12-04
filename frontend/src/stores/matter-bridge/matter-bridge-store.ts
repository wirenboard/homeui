import { makeAutoObservable, runInAction } from 'mobx';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow,
  resetMatterBridge, setLocalFabricLabel, setMatterBridgeExport, setMatterBridgeSettings, unpairFabric,
} from './api';
import type { MatterBridgeSettings, MatterBridgeStatus, MatterWindow } from './types';

/**
 * How long a bridge that does not answer is taken to be starting: after a restart of the
 * service or an update of its package it comes back in three quarters of a minute on a
 * controller.
 */
export const STARTING_MS = 120_000;

/** Polling: the state changes when somebody scans the code with a phone. */
export const POLL_INTERVAL_MS = 5000;

// How far before its time a window may end and still count as run out.
const WINDOW_END_SLACK_MS = 2000;

export default class MatterBridgeStore {
  status: MatterBridgeStatus | null = null;
  // The first answer has not arrived yet. Not the same as "no bridge".
  isLoading = true;
  isUnreachable = false;
  // As of the last request that failed.
  silentFor = 0;
  #silentSince: number | null = null;
  unpairingIndex: number | null = null;
  hasUnpairFailed = false;
  labellingIndex: number | null = null;
  // Apart from hasUnpairFailed: one flag would show a failed label inside the unpair dialog of
  // the next fabric.
  hasLabelFailed = false;
  checkingIndex: number | null = null;
  failedCheckIndex: number | null = null;
  isChangingWindow = false;
  isRenewingCode = false;
  // 409 lands here too: an app is pairing at this very moment, or the bridge is making its Matter
  // side anew after the last app left.
  hasWindowFailed = false;
  // Apart from hasWindowFailed: said in the dialog of the code, not under the button that adds a fabric.
  hasCodeFailed = false;
  // After the last fabric is removed opening takes a few seconds, and a spinner alone read as a hung page.
  isOpeningWindow = false;
  isResetting = false;
  hasResetFailed = false;
  // Kept until the next window opens: without it the code simply vanishes, and the person who went to
  // fetch a phone cannot tell a timeout from a fault.
  hasWindowExpired = false;
  isSavingSettings = false;
  hasSettingsFailed = false;
  // A set: two switches thrown in quick succession are both busy until each is answered. Replaced and
  // not changed in place, so that a page reading it as a prop is told.
  exportingDids: ReadonlySet<string> = new Set<string>();
  failedExportDid: string | null = null;
  // How far the clock of the controller is ahead of the clock of this browser, in milliseconds.
  clockOffset = 0;

  #timer: ReturnType<typeof setInterval> | null = null;
  // Requests are numbered because answers can come back out of order: a poll sent before
  // a change and answered after the re-read that followed it would put the old state
  // back on the page for five seconds - a switch that was thrown springing back.
  #asked = 0;
  #shown = 0;
  // When the pairing block last seen closes, on the clock of the controller. Kept apart
  // from the status: the code is dropped from it at that time, and the next answer still
  // has to tell a block that ran out from one that was closed.
  #openUntil: number | null = null;
  // Nobody is looking at the page: a re-read after a request that ended late keeps all
  // but the code. False in a store never started, which takes the code as it comes.
  #isLeft = false;

  // A tab that comes back shows the state of now - and not for a moment a code whose time ran out
  // meanwhile. A field, so that removeEventListener is given the same function.
  readonly #onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      runInAction(() => this.#forgetCodeIfOver());
      void this.fetch();
    }
  };

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  async fetch() {
    this.#asked += 1;
    const asked = this.#asked;
    try {
      const status = await getMatterBridgeStatus();
      if (asked < this.#shown) {
        return;
      }
      this.#shown = asked;
      runInAction(() => {
        this.clockOffset = status.now - Date.now();
        this.#noteWindowEnd(status);
        this.#openUntil = this.#isLeft ? null : status?.pairing?.closes_at ?? null;
        this.status = this.#isLeft && status?.pairing ? { ...status, pairing: null } : status;
        this.isUnreachable = false;
        this.silentFor = 0;
        this.#silentSince = null;
        this.isLoading = false;
      });
    } catch {
      if (asked < this.#shown) {
        return;
      }
      this.#shown = asked;
      runInAction(() => {
        // The last known state is kept: a page that empties itself on one failed request is
        // worse than a warning over the data. All but the pairing code, once its time is over.
        this.#forgetCodeIfOver();
        this.isUnreachable = true;
        this.#silentSince ??= Date.now();
        this.silentFor = Date.now() - this.#silentSince;
        this.isLoading = false;
      });
    }
  }

  /** Silent for so short a time that the service was most likely restarted or updated. */
  get isStarting() {
    return this.isUnreachable && this.silentFor < STARTING_MS;
  }

  async unpair(index: number) {
    this.unpairingIndex = index;
    this.hasUnpairFailed = false;
    return this.#ask(() => unpairFabric(index), (ok) => {
      this.unpairingIndex = null;
      this.hasUnpairFailed = !ok;
    });
  }

  /**
   * What an advice of the bridge calls reconnecting. A bridge left with no fabric makes its node
   * anew and waits for that itself before it opens.
   */
  async reconnect(index: number) {
    return await this.unpair(index) && this.openWindow();
  }

  async resetBridge() {
    this.isResetting = true;
    this.hasResetFailed = false;
    return this.#ask(resetMatterBridge, (ok) => {
      this.isResetting = false;
      this.hasResetFailed = !ok;
    });
  }

  async checkLink(index: number) {
    this.checkingIndex = index;
    this.failedCheckIndex = null;
    return this.#ask(() => checkFabricLink(index), (ok) => {
      this.checkingIndex = null;
      this.failedCheckIndex = ok ? null : index;
    });
  }

  /** An empty value clears the label. */
  async setLocalFabricLabel(index: number, value: string) {
    this.labellingIndex = index;
    this.hasLabelFailed = false;
    return this.#ask(() => setLocalFabricLabel(index, value), (ok) => {
      this.labellingIndex = null;
      this.hasLabelFailed = !ok;
    });
  }

  async setSettings(settings: Partial<MatterBridgeSettings>) {
    this.isSavingSettings = true;
    this.hasSettingsFailed = false;
    return this.#ask(() => setMatterBridgeSettings(settings), (ok) => {
      this.isSavingSettings = false;
      this.hasSettingsFailed = !ok;
    });
  }

  async setExport(did: string, enabled: boolean) {
    this.exportingDids = new Set([...this.exportingDids, did]);
    this.failedExportDid = null;
    return this.#ask(() => setMatterBridgeExport(did, enabled), (ok) => {
      this.exportingDids = new Set([...this.exportingDids].filter((busy) => busy !== did));
      if (!ok) {
        this.failedExportDid = did;
      }
    });
  }

  async openWindow() {
    this.isOpeningWindow = true;
    const ok = await this.#changeWindow(openMatterWindow);
    runInAction(() => {
      this.isOpeningWindow = false;
    });
    return ok;
  }

  async closeWindow() {
    return this.#changeWindow(closeMatterWindow);
  }

  async changeCode() {
    return this.#changeWindow(changeMatterCode, 'isRenewingCode', 'hasCodeFailed');
  }

  /** What a dialog said of its last attempt is not for the next fabric it is opened on. */
  forgetDialogFailures() {
    this.hasUnpairFailed = false;
    this.hasLabelFailed = false;
    this.hasCodeFailed = false;
    this.hasResetFailed = false;
  }

  /** Reads the state now and keeps it up to date while the tab is visible. */
  startWatching() {
    // The store is a singleton and the page mounts twice under StrictMode, so a second
    // start without a stop would leave the first timer running forever.
    this.stopWatching();
    // A page opened anew starts clean: a failure or "time is up" is said to whoever was here.
    this.hasWindowExpired = false;
    this.forgetDialogFailures();
    this.hasWindowFailed = false;
    this.hasSettingsFailed = false;
    this.failedCheckIndex = null;
    this.failedExportDid = null;
    this.#isLeft = false;
    void this.fetch();
    this.#timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void this.fetch();
      }
    }, POLL_INTERVAL_MS);
    document.addEventListener('visibilitychange', this.#onVisibilityChange);
  }

  stopWatching() {
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
    document.removeEventListener('visibilitychange', this.#onVisibilityChange);
    // The pairing code is a credential: it is not kept for whoever opens the page next. An
    // answer still on its way would put it back, so it is dropped as well.
    this.#asked += 1;
    this.#shown = this.#asked;
    this.#openUntil = null;
    this.#forgetCode();
    this.#isLeft = true;
  }

  /**
   * One request that changes the bridge, its busy flag already set by the caller: the state is
   * read again whatever the answer - /status is the truth, not this reply - and only then is
   * `done` told whether the request went through.
   */
  async #ask(call: () => Promise<unknown>, done: (_ok: boolean) => void) {
    let ok = true;
    try {
      await call();
    } catch {
      ok = false;
    }
    await this.fetch();
    runInAction(() => done(ok));
    return ok;
  }

  /**
   * Tells a window that ran out from one that was closed: it ends before its time when a fabric
   * is added or somebody closes it. The slack is for the poll that lands a moment before the
   * bridge closes the window.
   */
  #noteWindowEnd(next: MatterBridgeStatus) {
    if (!next || !this.status) {
      return;
    }
    if (next.pairing || next.fabrics.length > this.status.fabrics.length) {
      this.hasWindowExpired = false;
      return;
    }
    if (this.#openUntil !== null) {
      this.hasWindowExpired = Date.now() + this.clockOffset >= this.#openUntil - WINDOW_END_SLACK_MS;
    }
  }

  #forgetCode() {
    if (this.status?.pairing) {
      this.status = { ...this.status, pairing: null };
    }
  }

  #forgetCodeIfOver() {
    if (this.#openUntil !== null && Date.now() + this.clockOffset >= this.#openUntil) {
      this.#forgetCode();
    }
  }

  async #changeWindow(
    call: () => Promise<MatterWindow>,
    busy: 'isChangingWindow' | 'isRenewingCode' = 'isChangingWindow',
    failure: 'hasWindowFailed' | 'hasCodeFailed' = 'hasWindowFailed',
  ) {
    this[busy] = true;
    this[failure] = false;
    return this.#ask(call, (ok) => {
      this[busy] = false;
      this[failure] = !ok;
    });
  }
}
