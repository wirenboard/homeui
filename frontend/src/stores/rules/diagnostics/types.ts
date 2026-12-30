import type { RuleCheckDiagnostic } from '../types';

export interface ErrorLocation {
  path: string;
  line: number;
}

export interface RuntimeError {
  message: string;
  locations: ErrorLocation[];
  lastSeen: number;
}

export interface LineError {
  line: number;
  message: string;
}

export interface ControllerReport {
  savedContent: string | null;
  loadError: LineError | null;
  checkDiagnostics: RuleCheckDiagnostic[];
  runtimeErrors: LineError[];
}
