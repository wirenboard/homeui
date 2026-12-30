import type {
  ResolvedModule,
  RuleCheckResult,
  RuleFetchData,
  RuleListItem,
  RuleSaveData,
} from '@/stores/rules/types';
import { createRpcProxy } from './rpc';

interface EditorProxyMethods {
  ChangeState: (params: { path: string; state: boolean }) => Promise<void>;
  List: () => Promise<RuleListItem[]>;
  Load: (params: { path: string }) => Promise<RuleFetchData>;
  Save: (params: { path: string; content: string }) => Promise<RuleSaveData>;
  Remove: (params: { path: string }) => Promise<boolean>;
  Rename: (params: { path: string; new_path: string }) => Promise<void>;
  // Since wb-rules 4
  Check: (params: { path: string }) => Promise<RuleCheckResult>;
  ResolveModule: (params: { from: string; specifier: string }) => Promise<ResolvedModule>;
}

export const editorProxy = createRpcProxy<EditorProxyMethods>(
  'wbrules/Editor',
  ['ChangeState', 'List', 'Load', 'Save', 'Remove', 'Rename', 'Check', 'ResolveModule'],
);
