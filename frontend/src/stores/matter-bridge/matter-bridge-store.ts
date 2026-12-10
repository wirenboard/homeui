import { makeAutoObservable, runInAction } from 'mobx';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow,
  resetMatterBridge, setLocalFabricLabel, setMatterBridgeSettings, unpairFabric,
} from './api';
import type { MatterBridgeSettings, MatterBridgeStatus } from './types';

/** A silent bridge is taken to be starting this long: restarted or updated, it is back in 45 s. */
export const STARTING_MS = 120_000;

export const POLL_INTERVAL_MS = 5000;

// How far before its time a window may end and still count as run out.
const WINDOW_END_SLACK_MS = 2000;

export default class MatterBridgeStore {
  status: MatterBridgeStatus | null = null;
  // Until the first answer; not the same as "no bridge".
  isLoading = true;
  isUnreachable = false;
  // As of the last request that failed.
  silentFor = 0;
  #silentSince: number | null = null;
  unpairingIndex: number | null = null;
  hasUnpairFailed = false;
  labellingIndex: number | null = null;
  // Apart from hasUnpairFailed, or a failed label would show in the unpair dialog of the next fabric.
  hasLabelFailed = false;
  checkingIndex: number | null = null;
  failedCheckIndex: number | null = null;
  isChangingWindow = false;
  isRenewingCode = false;
  // A 409 too: an app is pairing right now, or the bridge is remaking its Matter side.
  hasWindowFailed = false;
  // Apart from hasWindowFailed: said in the dialog of the code, not under the button that adds a fabric.
  hasCodeFailed = false;
  // Opening after the last fabric left takes seconds: the page says so, a spinner alone looks hung.
  isOpeningWindow = false;
  isResetting = false;
  hasResetFailed = false;
  // Kept until the next window opens, or a code that just vanished cannot be told from a fault.
  hasWindowExpired = false;
  // Asked of the bridge and not answered yet: the page shows it at once, and keeps only it from a second click.
  savingSettings: Partial<MatterBridgeSettings> = {};
  hasSettingsFailed = false;
  // The controller's clock minus the browser's, in milliseconds.
  clockOffset = 0;

  // One change of the settings at a time: a new form rebuilds the devices that a new name would retell.
  #settingsInLine: Promise<unknown> = Promise.resolve();
  #timer: ReturnType<typeof setInterval> | null = null;
  // Numbered: a poll answered after the re-read that followed a change would put the old state back.
  #sentNo = 0;
  #shownNo = 0;
  // By the controller's clock: tells a pairing that ran out from one that was closed.
  #openUntil: number | null = null;
  // Nobody is on the page: a re-read after a request that ended late keeps all but the code.
  // False in a store never started, which takes the code as it comes.
  #isLeft = false;

  // A tab that comes back must not show for a moment a code whose time ran out meanwhile.
  // A field, so that removeEventListener is given the same function.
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
    this.#sentNo += 1;
    const sentNo = this.#sentNo;
    try {
      const status = await getMatterBridgeStatus();
      if (sentNo < this.#shownNo) {
        return;
      }
      this.#shownNo = sentNo;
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
      if (sentNo < this.#shownNo) {
        return;
      }
      this.#shownNo = sentNo;
      runInAction(() => {
        // The last state stays, a warning over it; all but the pairing code, once its time is over.
        this.#forgetCodeIfOver();
        this.isUnreachable = true;
        this.#silentSince ??= Date.now();
        this.silentFor = Date.now() - this.#silentSince;
        this.isLoading = false;
      });
    }
  }

  get isStarting() {
    return this.isUnreachable && this.silentFor < STARTING_MS;
  }

  get isSavingSettings() {
    return Object.keys(this.savingSettings).length > 0;
  }

  get isBridgeOffline() {
    return Boolean(this.status?.network_error) || this.isUnreachable;
  }

  async unpair(index: number) {
    this.unpairingIndex = index;
    this.hasUnpairFailed = false;
    return this.#ask(() => unpairFabric(index), (ok) => {
      this.unpairingIndex = null;
      this.hasUnpairFailed = !ok;
    });
  }

  // A bridge left with no fabric remakes its node before it opens a window.
  async reconnect(index: number) {
    // Nobody left on the page to pair: a window opened then would stand open for whoever finds it.
    return await this.unpair(index) && !this.#isLeft && this.openWindow();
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
    this.savingSettings = { ...this.savingSettings, ...settings };
    this.hasSettingsFailed = false;
    const asked = this.#settingsInLine.then(() => this.#ask(() => setMatterBridgeSettings(settings), (ok) => {
      // Dropped after the state is read again: a refused switch goes back to what the bridge holds.
      this.savingSettings = Object.fromEntries(Object.entries(this.savingSettings)
        .filter(([name]) => !Object.hasOwn(settings, name)));
      this.hasSettingsFailed ||= !ok;
    }));
    this.#settingsInLine = asked;
    return asked;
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

  forgetDialogFailures() {
    this.hasUnpairFailed = false;
    this.hasLabelFailed = false;
    this.hasCodeFailed = false;
    this.hasResetFailed = false;
  }

  startWatching() {
    // A singleton: a second start without a stop would leave the first timer running.
    this.stopWatching();
    // A page opened anew starts clean: a failure or "time is up" is said to whoever was here.
    this.hasWindowExpired = false;
    this.forgetDialogFailures();
    this.hasWindowFailed = false;
    this.hasSettingsFailed = false;
    this.failedCheckIndex = null;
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
    // The pairing code is a credential: not kept for the next visitor, nor put back by an answer on its way.
    this.#sentNo += 1;
    this.#shownNo = this.#sentNo;
    this.#openUntil = null;
    this.#forgetCode();
    this.#isLeft = true;
  }

  // /status is the truth, not this reply: read again whatever the answer, and only then tell `done`.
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

  // The slack is for a poll that lands a moment before the bridge closes a window that ran out.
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
    call: () => Promise<void>,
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
