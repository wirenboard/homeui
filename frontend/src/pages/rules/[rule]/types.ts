import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { ProblemsCount } from '@/components/code-editor';

export interface RuleEditorParams {
  /** Path of the saved rule, empty for a new one. */
  path: string;
  fileName: string;
  isLoaded: boolean;
}

export interface RuleEditor {
  extensions: Extension[];
  problemsCount: ProblemsCount;
  setView: (view: EditorView) => void;
  toggleProblems: () => void;
}
