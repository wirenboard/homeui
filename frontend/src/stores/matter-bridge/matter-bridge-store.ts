import { makeAutoObservable, runInAction } from 'mobx';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow,
  refusalOf, resetMatterBridge, setLocalFabricLabel, setMatterBridgeSettings, setPartMatterType, unpairFabric,
} from './api';
import { isNetworkErrorCode } from './network-error-codes';
import { STATUS_VERSION } from './status-version';
import {
  type MatterBridgeAction, type MatterBridgeMatterTypeRefusal, MatterBridgeNetworkErrorCode, type MatterBridgePart,
  type MatterBridgeRefusal, type MatterBridgeSettings, type MatterBridgeStatus,
} from './types';

export const STARTING_MS = 120_000;

export const POLL_INTERVAL_MS = 5000;

const WINDOW_END_SLACK_MS = 2000;

const DIALOG_ACTIONS: MatterBridgeAction[] = ['unpair', 'label', 'new_code', 'reset'];

export default class MatterBridgeStore {
  status: MatterBridgeStatus | null = null;
  foreignStatus: { version: number | null } | null = null;
  isLoading = true;
  isUnreachable = false;
  silentFor = 0;
  #silentSince: number | null = null;
  // One field per action: a refused rename must not show in the unpair dialog.
  refused: Partial<Record<Exclude<MatterBridgeAction, 'check'>, MatterBridgeRefusal>> & {
    check?: Partial<Record<number, MatterBridgeRefusal>>;
  } = {};
  unpairingIndex: number | null = null;
  labellingIndex: number | null = null;
  checking: number[] = [];
  isChangingWindow = false;
  isRenewingCode = false;
  isOpeningWindow = false;
  isResetting = false;
  hasWindowExpired = false;
  savingSettings: Partial<MatterBridgeSettings> = {};
  changingMatterTypeOf: MatterBridgePart['key'] | null = null;
  matterTypeRefusal: MatterBridgeMatterTypeRefusal | null = null;
  clockOffset = 0;

  #settingsInLine: Promise<unknown> = Promise.resolve();
  #timer: ReturnType<typeof setInterval> | null = null;
  // Show only the newest answer: an older poll would bring back the state before an action.
  #generation = 0;
  #shownGeneration = 0;
  #openUntil: number | null = null;
  #isStopped = false;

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
    try {
      const status = await this.#fetchNewest();
      if (status) {
        runInAction(() => this.#applyStatus(status));
      }
    } catch {
      runInAction(() => this.#applyNoAnswer());
    }
  }

  get isStarting() {
    return this.status?.network_error?.code === MatterBridgeNetworkErrorCode.Starting
      || (this.isUnreachable && this.silentFor < STARTING_MS);
  }

  get isSavingSettings() {
    return Object.keys(this.savingSettings).length > 0;
  }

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

  async setLocalFabricLabel(index: number, value: string) {
    this.labellingIndex = index;
    this.#forget('label');
    return this.#askThenReread(() => setLocalFabricLabel(index, value), (refusal) => {
      this.labellingIndex = null;
      this.#note('label', refusal);
    });
  }

  async setMatterType(part: MatterBridgePart, matterType: string) {
    this.changingMatterTypeOf = part.key;
    this.matterTypeRefusal = null;
    return this.#askThenReread(() => setPartMatterType(part.device.did, part.pid, matterType), (refusal) => {
      this.changingMatterTypeOf = null;
      this.matterTypeRefusal = refusal ? { key: part.key, refusal } : null;
    });
  }

  forgetMatterTypeRefusal() {
    this.matterTypeRefusal = null;
  }

  async setSettings(settings: Partial<MatterBridgeSettings>) {
    this.savingSettings = { ...this.savingSettings, ...settings };
    this.#forget('settings');
    const asked = this.#settingsInLine.then(() => this.#askThenReread(
      () => setMatterBridgeSettings(settings),
      (refusal) => {
        this.savingSettings = Object.fromEntries(Object.entries(this.savingSettings)
          .filter(([name]) => !Object.hasOwn(settings, name)));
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
    this.stopWatching();
    this.hasWindowExpired = false;
    this.refused = {};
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
    // Forget the pairing code and drop answers still on the way: the next visitor must not see the code.
    this.#stopTakingAnswers();
    this.#openUntil = null;
    this.#forgetCode();
  }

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
    if (!actions.some((action) => Object.hasOwn(this.refused, action))) {
      return;
    }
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

  async #fetchNewest(): Promise<MatterBridgeStatus | null> {
    this.#generation += 1;
    const generation = this.#generation;
    try {
      const status = await getMatterBridgeStatus();
      return this.#takeIfNewest(generation) ? status : null;
    } catch (error) {
      if (this.#takeIfNewest(generation)) {
        throw error;
      }
      return null;
    }
  }

  #takeIfNewest(generation: number) {
    if (this.#isStopped || generation < this.#shownGeneration) {
      return false;
    }
    this.#shownGeneration = generation;
    return true;
  }

  #stopTakingAnswers() {
    this.#isStopped = true;
    this.#shownGeneration = this.#generation + 1;
  }

  #applyStatus(status: MatterBridgeStatus) {
    this.isUnreachable = false;
    this.silentFor = 0;
    this.#silentSince = null;
    this.isLoading = false;
    if (status.status_version !== STATUS_VERSION) {
      this.foreignStatus = { version: Number.isFinite(status.status_version) ? status.status_version : null };
      this.#openUntil = null;
      this.status = null;
      return;
    }
    this.foreignStatus = null;
    this.clockOffset = status.now - Date.now();
    this.#noteWindowEnd(status);
    this.#openUntil = status.pairing?.closes_at ?? null;
    this.status = status;
    this.#forgetPastNetworkRefusals(status);
  }

  #forgetPastNetworkRefusals({ network_error: networkError, connector_config_error: brokenFile }: MatterBridgeStatus) {
    const isPast = (refusal: MatterBridgeRefusal | undefined) => (
      refusal !== undefined && isNetworkErrorCode(refusal.code)
        && refusal.code !== networkError?.code && refusal.code !== brokenFile?.code
    );
    const { check = {}, ...byAction } = this.refused;
    this.#forget(...(Object.keys(byAction) as Exclude<MatterBridgeAction, 'check'>[])
      .filter((action) => isPast(byAction[action])));
    Object.entries(check).filter(([, refusal]) => isPast(refusal))
      .forEach(([index]) => this.#forgetCheck(Number(index)));
  }

  #applyNoAnswer() {
    this.#forgetCodeIfOver();
    this.isUnreachable = true;
    this.#silentSince ??= Date.now();
    this.silentFor = Date.now() - this.#silentSince;
    this.isLoading = false;
  }

  #noteWindowEnd(next: MatterBridgeStatus) {
    if (!this.status) {
      return;
    }
    if (next.pairing || (next.fabrics?.length ?? 0) > (this.status.fabrics?.length ?? 0)) {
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
