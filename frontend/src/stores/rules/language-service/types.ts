import type { CompletionSource } from '@codemirror/autocomplete';
import type { Diagnostic } from '@codemirror/lint';
import type { Extension } from '@codemirror/state';
import type { SymbolDisplayPart } from 'typescript';
import type { ResolvedModule } from '../types';

export type ModuleResolver = (from: string, specifier: string) => Promise<ResolvedModule>;

export interface LanguageServiceParams {
  /** Path of the rule relative to the rules directory. */
  path: string;
  /** Contents of wb-rules.d.ts installed on the controller. */
  types: string;
  resolveModule: ModuleResolver;
  /** The diagnostics may have changed without an edit. */
  onImportsChange: () => void;
}

export interface LanguageService {
  extensions: Extension[];
  completionSource: CompletionSource;
  getDiagnostics: () => Diagnostic[];
  setControlsRegistry: (declaration: string) => void;
  /** Rereads the imported modules, they may have changed on the controller. */
  reloadImports: () => void;
}

export interface ImportLoaderParams {
  /** Path of the open rule in the virtual file system. */
  rootFile: string;
  /** Path of the open rule as the controller knows it. */
  rulePath: string;
  resolveModule: ModuleResolver;
  writeFile: (path: string, content: string) => void;
  deleteFile: (path: string) => void;
}

export interface ImportLoader {
  load: (ruleSource: string) => Promise<boolean>;
  reset: () => void;
}

export interface SymbolInfo {
  displayParts?: SymbolDisplayPart[];
  documentation?: SymbolDisplayPart[];
}

export interface ControlInfo {
  id: string;
  /** The type as the device declares it, it may be unknown to homeui. */
  declaredType: string;
  isSystem: boolean;
}
