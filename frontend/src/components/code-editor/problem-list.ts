import { type EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { getShownDiagnostics, isDiagnosticsUpdate } from './problems';
import type { Problem, ProblemListParams } from './types';

const getProblems = (state: EditorState): Problem[] => {
  const currentLine = state.doc.lineAt(state.selection.main.head).number;
  return getShownDiagnostics(state)
    .map(({ diagnostic: { severity, message }, from, line }) => ({
      from, line, severity, message, isCurrent: line === currentLine,
    }))
    .sort((a, b) => a.from - b.from);
};

/** Reports the diagnostics of problems() for a list outside the editor. */
export const problemList = ({ onChange, onToggle }: ProblemListParams) => [
  EditorView.updateListener.of((update) => {
    if (update.docChanged || update.selectionSet || isDiagnosticsUpdate(update)) {
      onChange(getProblems(update.state));
    }
  }),
  // The default keymap opens the panel of CodeMirror
  Prec.high(keymap.of([{
    key: 'Mod-Shift-m',
    run: () => {
      onToggle();
      return true;
    },
  }])),
];

export const goToProblem = (view: EditorView, { from }: Problem) => {
  view.dispatch({ selection: { anchor: from }, effects: EditorView.scrollIntoView(from, { y: 'center' }) });
  // The on-screen keyboard would cover the code
  if (!window.matchMedia('(pointer: coarse)').matches) {
    view.focus();
  }
};
