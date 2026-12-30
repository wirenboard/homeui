import { makeAutoObservable, runInAction } from 'mobx';
import { editorProxy, mqttClient } from '@/services';
import { isConnectionError } from '@/services/rpc-error';
import type { Rule, RuleCheckDiagnostic, RuleSaveData } from '../types';
import { getErrorLine, getFirstLine, isInRule, parseErrorLocations } from './error-location';
import type { ControllerReport, LineError, RuntimeError } from './types';

const MAX_RUNTIME_ERRORS = 200;
const MAX_CHECK_ATTEMPTS = 40;
// wb-rules reports a reloaded file after running it, so the errors of the new version come first
const RELOAD_TIME = 1000;

const toLineError = (message: string | undefined, line: number | null): LineError | null => (
  message && line ? { line, message: getFirstLine(message) } : null
);

/** What the controller says about the open rule: its load error, the result of its check and the runtime errors. */
export default class RuleDiagnosticsStore {
  public path = '';
  /** Grows when a rule file changes on the controller. */
  public revision = 0;
  /** The file on the controller. All the diagnostics refer to its lines. */
  private _savedContent: string | null = null;
  private _loadError: LineError | null = null;
  private _checkDiagnostics: RuleCheckDiagnostic[] = [];
  private _runtimeErrors = new Map<string, RuntimeError>();
  private _savingPath: string | null = null;
  private _checkId = 0;

  constructor() {
    makeAutoObservable(this);
  }

  get report(): ControllerReport {
    return {
      savedContent: this._savedContent,
      loadError: this._loadError,
      checkDiagnostics: this._checkDiagnostics,
      runtimeErrors: this._lineErrors,
    };
  }

  open({ initName, content, error }: Rule) {
    this.path = initName;
    this._savedContent = content;
    this._loadError = toLineError(error?.message, error?.errorLine);
    void this._check();
  }

  close() {
    this.path = '';
    this._savedContent = null;
    this._loadError = null;
    this._checkDiagnostics = [];
    this._checkId += 1;
  }

  recordError(payload: string) {
    const locations = parseErrorLocations(payload);
    if (!locations.length) {
      return;
    }
    const key = locations.map(({ path, line }) => `${path}:${line}`).join('\n');
    // Reinserted to keep the map ordered by time
    this._runtimeErrors.delete(key);
    this._runtimeErrors.set(key, { locations, message: getFirstLine(payload), lastSeen: Date.now() });
    if (this._runtimeErrors.size > MAX_RUNTIME_ERRORS) {
      this._runtimeErrors.delete(this._runtimeErrors.keys().next().value);
    }
  }

  /** Drops the errors of the previous version, but not the ones logged while the saved version was loading. */
  async trackSave(path: string, content: string, save: () => Promise<RuleSaveData>): Promise<RuleSaveData> {
    const startedAt = Date.now();
    const previousErrors = this._lineErrors;
    this._savingPath = path;
    try {
      const result = await save();
      runInAction(() => {
        this.revision += 1;
        this._dropRuntimeErrors(path, startedAt);
        if (path === this.path) {
          this._dropFixedErrors(previousErrors, content);
          this._savedContent = content;
          this._loadError = toLineError(result.error, getErrorLine(result.traceback, path));
          void this._check();
        }
      });
      return result;
    } finally {
      runInAction(() => {
        this._savingPath = null;
      });
    }
  }

  /** The file was reloaded: saved here or changed outside the editor. */
  async handleRuleChange(path: string) {
    if (path === this._savingPath) {
      return;
    }
    this.revision += 1;
    this._dropRuntimeErrors(path, Date.now() - RELOAD_TIME);
    if (path !== this.path) {
      return;
    }
    const rule = await editorProxy.Load({ path }).catch(() => null);
    runInAction(() => {
      if (path === this.path) {
        this._savedContent = rule?.content ?? null;
        this._loadError = toLineError(rule?.error?.message, getErrorLine(rule?.error?.traceback, path));
        void this._check();
      }
    });
  }

  /** The last runtime error of every line of the open rule. */
  private get _lineErrors(): LineError[] {
    const messages = new Map<number, string>();
    this._runtimeErrors.forEach(({ locations, message }) => {
      const location = locations.find((item) => isInRule(item, this.path));
      if (location) {
        messages.set(location.line, message);
      }
    });
    return Array.from(messages, ([line, message]) => ({ line, message }));
  }

  private _dropRuntimeErrors(path: string, before: number) {
    this._runtimeErrors.forEach(({ locations, lastSeen }, key) => {
      if (lastSeen < before && locations.some((location) => isInRule(location, path))) {
        this._runtimeErrors.delete(key);
      }
    });
  }

  /** The old version may fail once more during the save: the same message, but its line has another text now. */
  private _dropFixedErrors(previousErrors: LineError[], content: string) {
    const [oldLines, newLines] = [this._savedContent ?? '', content].map((text) => text.split(/\r?\n/));
    this._runtimeErrors.forEach(({ locations, message }, key) => {
      const line = locations.find((location) => isInRule(location, this.path))?.line;
      if (oldLines[line - 1] !== newLines[line - 1]
        && previousErrors.some((error) => error.line === line && error.message === message)) {
        this._runtimeErrors.delete(key);
      }
    });
  }

  private async _check() {
    this._checkId += 1;
    this._checkDiagnostics = [];
    const { path, _checkId: id } = this;
    for (let attempt = 0; attempt < MAX_CHECK_ATTEMPTS && id === this._checkId; attempt += 1) {
      try {
        if (!await editorProxy.hasMethod('Check')) {
          return;
        }
        const { status, diags } = await editorProxy.Check({ path });
        if (status !== 'pending') {
          runInAction(() => {
            if (id === this._checkId) {
              this._checkDiagnostics = diags ?? [];
            }
          });
          return;
        }
      } catch (error) {
        if (!isConnectionError(error)) {
          return;
        }
        await mqttClient.whenConnected();
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(700 + attempt * 100, 2000)));
    }
  }
}
