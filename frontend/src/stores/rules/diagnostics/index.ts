import RuleDiagnosticsStore from './rule-diagnostics-store';

export { getErrorLine } from './error-location';
export { getControllerDiagnostics } from './controller-diagnostics';

const ruleDiagnosticsStore = new RuleDiagnosticsStore();
export { ruleDiagnosticsStore, RuleDiagnosticsStore };
