export interface Boot {
  hash: string;
  start: number;
  end?: number;
}

export interface Cursor {
  id?: string;
  direction: 'backward' | 'forward';
}

export enum LogLevel {
  Emergency,
  Alert,
  Critical,
  Error,
  Warning,
  Notice,
  Info,
  Debug,
}

export interface Log {
  time: number;
  level: LogLevel;
  msg: string;
  service: string;
  cursor?: string;
}

export interface LoadLogsParams {
  boot?: Boot;
  service?: string;
  cursor?: Cursor;
  pattern?: string;
  levels?: LogLevel[];
  regex?: boolean;
  'case-sensitive'?: boolean;
  limit?: number;
  time?: number;
  timeout?: number;
}

export interface LoadLogsResult {
  logs: Log[];
  complete: boolean;
  start?: string;
  end?: string;
  time?: number;
}
