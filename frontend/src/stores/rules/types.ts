interface RuleTemplateData {
  line: number;
  name: string;
}

export interface RuleError {
  message: string;
  traceback?: RuleTemplateData[];
}

export interface RuleListItem {
  virtualPath: string;
  enabled: boolean;
  error?: RuleError;
  rules: RuleTemplateData[];
  devices: RuleTemplateData[];
  timers: RuleTemplateData[];
}

export interface RuleFetchData {
  content?: string;
  enabled: boolean;
  error?: RuleError;
}

export interface RuleSaveData {
  path: string;
  error?: string;
  traceback?: RuleTemplateData[];
}

export interface Rule extends RuleFetchData {
  name: string;
  initName: string;
  content?: string;
  error?: RuleError & {
    errorLine?: number | null;
  };
}

// Error codes of the wb-rules Editor RPC that need their own message
export enum EditorErrorCode {
  HiddenFile = 1000,
  OutsideDir = 1010,
}

export type RuleLevel = 'info' | 'warning' | 'error' | 'debug';

export interface RuleLog {
  level: RuleLevel;
  payload: string;
  time: number;
}

export interface SequencedRuleLog {
  /** The row's React key. */
  seq: number;
  log: RuleLog;
}

export interface RulesConsoleRowProps {
  log: RuleLog;
}
