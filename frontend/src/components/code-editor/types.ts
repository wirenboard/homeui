import { type Diagnostic } from '@codemirror/lint';
import { type EditorState, type Extension } from '@codemirror/state';
import { type EditorView } from '@codemirror/view';
import { type BasicSetupOptions } from '@uiw/react-codemirror';

export interface ProblemsCount {
  errors: number;
  total: number;
}

export interface ProblemsParams {
  getDiagnostics: (state: EditorState) => Diagnostic[];
  onCountChange: (count: ProblemsCount) => void;
}

export interface Problem {
  from: number;
  line: number;
  severity: Diagnostic['severity'];
  message: string;
  /** The caret is on the same line. */
  isCurrent: boolean;
}

export interface ProblemListParams {
  onChange: (problems: Problem[]) => void;
  onToggle: () => void;
}

export interface CodeEditorProps {
  text: string;
  errorLines?: number[] | null;
  autoFocus?: boolean;
  extensions: Extension[];
  basicSetup?: boolean | BasicSetupOptions;
  onChange: (_val: string) => void;
  onSave?: () => void;
  onCreateEditor?: (_view: EditorView, _state: EditorState) => void;
}
