import { makeAutoObservable, runInAction } from 'mobx';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow,
  refusalOf, resetMatterBridge, setLocalFabricLabel, setMatterBridgeSettings, unpairFabric,
} from './api';
import { STATUS_VERSION } from './status-version';
import {
  type MatterBridgeAction, MatterBridgeNetworkErrorCode, type MatterBridgeRefusal, type MatterBridgeSettings,
  type MatterBridgeStatus,
} from './types';

/** A restart or an update takes about a minute: a bridge silent for less than this is starting, not broken. */
export const STARTING_MS = 120_000;

export const POLL_INTERVAL_MS = 5000;

// How far before its time a window may end and still count as run out.
const WINDOW_END_SLACK_MS = 2000;

// Said in a dialog: forgotten when it closes, or a refusal would show in the next one.
const DIALOG_ACTIONS: MatterBridgeAction[] = ['unpair', 'label', 'new_code', 'reset'];

export default class MatterBridgeStore {
  status: MatterBridgeStatus | null = null;
  // The status_version of a bridge whose /status this page does not read, null with none at all; then status is null.
  foreignStatus: { version: number | null } | null = null;
  // Until the first answer; not the same as "no bridge".
  isLoading = true;
  isUnreachable = false;
  // As of the last request that failed.
  silentFor = 0;
  #silentSince: number | null = null;
  // The last refusal of each request, kept apart: a refused label must not show in the unpair dialog, nor a
  // refused code under the button that pairs. Of a check, the last of each fabric: two are checked at once.
  refused: Partial<Record<Exclude<MatterBridgeAction, 'check'>, MatterBridgeRefusal>> & {
    check?: Partial<Record<number, MatterBridgeRefusal>>;
  } = {};
  unpairingIndex: number | null = null;
  labellingIndex: number | null = null;
  // The bridge checks two fabrics at once: each is busy, and refused, on its own.
  checking: number[] = [];
  isChangingWindow = false;
  isRenewingCode = false;
  // Opening after the last fabric left takes seconds: the page says so, a spinner alone looks hung.
  isOpeningWindow = false;
  isResetting = false;
  // Kept until the next window opens, or a code that just vanished cannot be told from a fault.
  hasWindowExpired = false;
  // Asked of the bridge and not answered yet: the page shows it at once, and keeps only it from a second click.
  savingSettings: Partial<MatterBridgeSettings> = {};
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
  // A request that ends after the page closed must not bring the code back.
  #isStopped = false;

  // A tab that comes back must not show for a moment a code whose time ran out meanwhile.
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
      if (!this.#acceptAnswer(sentNo)) {
        return;
      }
      runInAction(() => {
        this.isUnreachable = false;
        this.silentFor = 0;
        this.#silentSince = null;
        this.isLoading = false;
        // No field of another version is read: one renamed would break the page instead of saying why.
        if (status.status_version !== STATUS_VERSION) {
          this.foreignStatus = { version: Number.isFinite(status.status_version) ? status.status_version : null };
          this.#openUntil = null;
          this.status = null;
          return;
        }
        this.foreignStatus = null;
        this.clockOffset = status.now - Date.now();
        this.#noteWindowEnd(status);
        this.#openUntil = this.#isStopped ? null : status.pairing?.closes_at ?? null;
        this.status = this.#isStopped && status.pairing ? { ...status, pairing: null } : status;
      });
    } catch {
      if (!this.#acceptAnswer(sentNo)) {
        return;
      }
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

  /** Starting, by its own word or by a silence shorter than a restart takes. */
  get isStarting() {
    return this.status?.network_error?.code === MatterBridgeNetworkErrorCode.Starting
      || (this.isUnreachable && this.silentFor < STARTING_MS);
  }

  get isSavingSettings() {
    return Object.keys(this.savingSettings).length > 0;
  }

  /** The package to update when the bridge and this page read /status differently; null while they agree. */
  get packageToUpdate() {
    if (!this.foreignStatus) {
      return null;
    }
    const { version } = this.foreignStatus;
    return version !== null && version > STATUS_VERSION ? 'wb-mqtt-homeui' : 'wb-mqtt-matter-bridge';
  }

  get isBridgeOffline() {
    return Boolean(this.status?.network_error) || this.isUnreachable;
  }

  async unpair(index: number) {
    this.unpairingIndex = index;
    this.#forget('unpair');
    return this.#askThenReread(() => unpairFabric(index), (refusal) => {
      this.unpairingIndex = null;
      this.#note('unpair', refusal);
    });
  }

  async reconnect(index: number) {
    // A window opened now would stand open for whoever finds it.
    return await this.unpair(index) && !this.#isStopped && this.openWindow();
  }

  async resetBridge() {
    this.isResetting = true;
    this.#forget('reset');
    return this.#askThenReread(resetMatterBridge, (refusal) => {
      this.isResetting = false;
      this.#note('reset', refusal);
    });
  }

  async checkLink(index: number) {
    this.checking = [...this.checking.filter((one) => one !== index), index];
    this.#forgetCheck(index);
    return this.#askThenReread(() => checkFabricLink(index), (refusal) => {
      this.checking = this.checking.filter((one) => one !== index);
      this.#forgetCheck(index);
      if (refusal) {
        this.refused = { ...this.refused, check: { ...this.refused.check, [index]: refusal } };
      }
    });
  }

  /** An empty value clears the label. */
  async setLocalFabricLabel(index: number, value: string) {
    this.labellingIndex = index;
    this.#forget('label');
    return this.#askThenReread(() => setLocalFabricLabel(index, value), (refusal) => {
      this.labellingIndex = null;
      this.#note('label', refusal);
    });
  }

  async setSettings(settings: Partial<MatterBridgeSettings>) {
    this.savingSettings = { ...this.savingSettings, ...settings };
    this.#forget('settings');
    const asked = this.#settingsInLine.then(() => this.#askThenReread(
      () => setMatterBridgeSettings(settings),
      (refusal) => {
        // Dropped after the state is read again: a refused switch goes back to what the bridge holds.
        this.savingSettings = Object.fromEntries(Object.entries(this.savingSettings)
          .filter(([name]) => !Object.hasOwn(settings, name)));
        // A change in line after a refused one does not hide that refusal.
        if (refusal) {
          this.#note('settings', refusal);
        }
      },
    ));
    this.#settingsInLine = asked;
    return asked;
  }

  async openWindow() {
    this.isOpeningWindow = true;
    const ok = await this.#changeWindow(openMatterWindow, 'pair');
    runInAction(() => {
      this.isOpeningWindow = false;
    });
    return ok;
  }

  async closeWindow() {
    return this.#changeWindow(closeMatterWindow, 'close');
  }

  async changeCode() {
    return this.#changeWindow(changeMatterCode, 'new_code', 'isRenewingCode');
  }

  forgetDialogFailures() {
    this.#forget(...DIALOG_ACTIONS);
  }

  startWatching() {
    // A singleton: a second start without a stop would leave the first timer running.
    this.stopWatching();
    // A page opened anew starts clean: a failure or "time is up" is said to whoever was here.
    this.hasWindowExpired = false;
    this.refused = {};
    // Nor is the state of the last visit shown, or its silence counted: the bridge may have changed since.
    this.status = null;
    this.foreignStatus = null;
    this.isLoading = true;
    this.isUnreachable = false;
    this.silentFor = 0;
    this.#silentSince = null;
    this.#isStopped = false;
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
    // The pairing code is a credential: not kept for the next visitor.
    this.#dropAnswersOnTheirWay();
    this.#openUntil = null;
    this.#forgetCode();
    this.#isStopped = true;
  }

  // /status is the truth, not this reply.
  async #askThenReread(call: () => Promise<unknown>, done: (_refusal: MatterBridgeRefusal | null) => void) {
    let refusal: MatterBridgeRefusal | null = null;
    try {
      await call();
    } catch (error) {
      refusal = refusalOf(error);
    }
    await this.fetch();
    runInAction(() => done(refusal));
    return refusal === null;
  }

  #note(action: Exclude<MatterBridgeAction, 'check'>, refusal: MatterBridgeRefusal | null) {
    this.#forget(action);
    if (refusal) {
      this.refused = { ...this.refused, [action]: refusal };
    }
  }

  #forget(...actions: MatterBridgeAction[]) {
    this.refused = Object.fromEntries(Object.entries(this.refused)
      .filter(([action]) => !actions.includes(action as MatterBridgeAction)));
  }

  #forgetCheck(index: number) {
    const others = Object.entries(this.refused.check ?? {}).filter(([one]) => Number(one) !== index);
    this.#forget('check');
    if (others.length > 0) {
      this.refused = { ...this.refused, check: Object.fromEntries(others) };
    }
  }

  #acceptAnswer(sentNo: number) {
    if (sentNo < this.#shownNo) {
      return false;
    }
    this.#shownNo = sentNo;
    return true;
  }

  #dropAnswersOnTheirWay() {
    this.#sentNo += 1;
    this.#shownNo = this.#sentNo;
  }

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

  // Pairing and cancelling are said in one place: a new try of either forgets the refusal of both.
  async #changeWindow(
    call: () => Promise<void>,
    action: Extract<MatterBridgeAction, 'pair' | 'close' | 'new_code'>,
    busy: 'isChangingWindow' | 'isRenewingCode' = 'isChangingWindow',
  ) {
    this[busy] = true;
    const shared: MatterBridgeAction[] = action === 'new_code' ? [action] : ['pair', 'close'];
    this.#forget(...shared);
    return this.#askThenReread(call, (refusal) => {
      this[busy] = false;
      this.#forget(...shared);
      this.#note(action, refusal);
    });
  }
}
