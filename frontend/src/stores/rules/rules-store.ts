import { makeAutoObservable, runInAction } from 'mobx';
import { editorProxy, mqttClient } from '@/services';
import { generateNextId } from '@/utils/id';
import { getErrorLine, ruleDiagnosticsStore } from './diagnostics';
import { getRuleFileExtension, RULE_FILE_EXTENSION_RX } from './rule-file-extension';
import type { Rule, RuleError, RuleLevel, RuleListItem, RuleLog } from './types';

export const MAX_MESSAGES = 500;

export default class RulesStore {
  public rule?: Rule = {
    name: '',
    enabled: true,
    initName: '',
  };
  public rules: RuleListItem[] = [];
  public isRuleDebugEnabled = false;
  public logs: RuleLog[] = [];
  /** Counts every log ever appended, so it keeps growing once the buffer is capped. Row keys and the auto-scroll rely on that. */
  public totalAppended = 0;
  public logLevelFilter = 'all';

  constructor() {
    makeAutoObservable(this);
  }

  setLogLevelFilter(value: string) {
    this.logLevelFilter = value;
  }

  async load(path: string): Promise<Rule> {
    return mqttClient.whenConnected()
      .then(() => editorProxy.Load({ path }))
      .then((res) => {
        runInAction(() => {
          this.rule = {
            initName: path,
            name: path,
            enabled: res.enabled,
            content: res.content,
          };
          if (res.error) {
            this.setError(res.error);
          }
        });

        return this.rule;
      });
  }

  setRule(value: string) {
    this.rule.content = value;
    if (this.rule.error) {
      this.rule.error.errorLine = null;
    }
  }

  setRuleName(value: string) {
    this.rule.name = value;
  }

  setRuleError(error: string) {
    this.rule.error = {
      message: error,
    };
  }

  resetRule() {
    this.rule = {
      name: '',
      initName: '',
      content: '',
      enabled: true,
      error: null,
    };
  }

  async save(rule: Rule): Promise<string> {
    let path = rule.initName;
    if (!path) {
      path = await this._getRulePath(rule.name);
    }

    return ruleDiagnosticsStore
      .trackSave(path, rule.content, () => editorProxy.Save({ path, content: rule.content }))
      .then(async (res) => {
        runInAction(() => {
          if (res.error) {
            this.setError({
              message: res.error,
              traceback: res.traceback,
            }, res.path);
          } else {
            rule.error = null;
          }
        });
        return res.path;
      });
  }

  async rename(oldName: string, newName: string): Promise<string> {
    const path = await this._getRulePath(newName, getRuleFileExtension(oldName));
    return editorProxy.Rename({ path: oldName, new_path: path })
      .then(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return path;
      });
  }

  async checkIsNameUnique(name: string): Promise<boolean> {
    const path = await this._getRulePath(name, getRuleFileExtension(this.rule.initName));
    const list = await this.getList();
    if (list.some((rule) => rule.virtualPath === path)) {
      throw new Error('file-exists');
    }

    return true;
  }

  getValidRuleName(path: string, extension = '.js'): string {
    return RULE_FILE_EXTENSION_RX.test(path) ? path : `${path}${extension}`;
  }

  async changeState(path: string, state: boolean): Promise<void> {
    await editorProxy.ChangeState({ path, state });
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await this.getList();
  }

  async getList(): Promise<RuleListItem[]> {
    return mqttClient.whenConnected()
      .then(() => editorProxy.List())
      .then((rules) => {
        return runInAction(() => {
          this.rules = rules;
          return this.rules;
        });
      });
  }

  async copyRule(path: string) {
    const copiedRule = await this.load(path);
    copiedRule.name = generateNextId(
      this.rules.map((rule) => rule.virtualPath.replace(RULE_FILE_EXTENSION_RX, '')),
      copiedRule.name.replace(RULE_FILE_EXTENSION_RX, ''),
    );
    const copiedRuleName = await this.save({ ...copiedRule, initName: copiedRule.name + getRuleFileExtension(path) });
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await this.changeState(copiedRuleName, false);
  }

  async deleteRule(path: string) {
    return editorProxy.Remove({ path }).then((res) => {
      if (res) {
        runInAction(() => {
          this.rules = this.rules.filter((rule) => rule.virtualPath !== path);
        });
      }
    });
  }

  setError(error: RuleError, path = this.rule.initName) {
    this.rule.error = {
      message: error?.message || '',
      errorLine: getErrorLine(error?.traceback, path),
    };
  }

  subscribeRuleDebugging() {
    mqttClient.addStickySubscription('/devices/wbrules/controls/Rule debugging', ({ payload }) => {
      runInAction(() => {
        this.isRuleDebugEnabled = payload === '1';
      });
    });
  }

  toggleRuleDebugging() {
    runInAction(() => {
      const value = !this.isRuleDebugEnabled;
      mqttClient.send('/devices/wbrules/controls/Rule debugging/on', String(Number(value)), false, 1);
      this.isRuleDebugEnabled = value;
    });
  }

  subscribeRulesLogs() {
    mqttClient.addStickySubscription('/wbrules/log/+', ({ topic, payload }) => {
      const level = topic.replace(/^.*\//, '') as RuleLevel;
      runInAction(() => {
        if (this.logs.length === MAX_MESSAGES) {
          this.logs.shift();
        }
        this.logs.push({
          level,
          payload: payload.trim(),
          time: new Date().getTime(),
        });
        this.totalAppended += 1;
      });
      if (level === 'error') {
        ruleDiagnosticsStore.recordError(payload.trim());
      }
    });
    mqttClient.addStickySubscription('/wbrules/updates/changed', ({ payload }) => {
      void ruleDiagnosticsStore.handleRuleChange(payload);
    });
  }

  unSubscribeRulesLogs() {
    mqttClient.unsubscribe('/wbrules/log/+');
    mqttClient.unsubscribe('/wbrules/updates/changed');
  }

  clearLogs() {
    this.logs = [];
  }

  /** wb-rules before version 4 accepts only .js files. */
  private async _getRulePath(name: string, extension?: string): Promise<string> {
    const path = this.getValidRuleName(name, extension);
    return path.endsWith('.js') || await editorProxy.hasMethod('Check') ? path : `${path}.js`;
  }
}
