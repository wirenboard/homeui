import {
  type Diagnostic,
  forEachDiagnostic,
  linter,
  lintGutter,
  setDiagnosticsEffect,
} from '@codemirror/lint';
import type { EditorState, Range } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view';
import { isLintRefresh } from './lint-refresh';
import type { ProblemsParams } from './types';

class ProblemWidget extends WidgetType {
  constructor(private _text: string, private _severity: Diagnostic['severity']) {
    super();
  }

  eq(other: ProblemWidget) {
    return other._text === this._text && other._severity === this._severity;
  }

  toDOM() {
    const element = document.createElement('span');
    element.className = `codeEditor-problem codeEditor-problem--${this._severity}`;
    element.textContent = this._text;
    return element;
  }
}

export const getShownDiagnostics = (state: EditorState) => {
  const diagnostics: { diagnostic: Diagnostic; from: number; line: number }[] = [];
  forEachDiagnostic(state, (diagnostic, from) => {
    diagnostics.push({ diagnostic, from, line: state.doc.lineAt(from).number });
  });
  return diagnostics;
};

const getDecorations = (state: EditorState) => {
  const lines = new Map<number, Diagnostic[]>();
  getShownDiagnostics(state).forEach(({ diagnostic, line }) => {
    lines.set(line, [...(lines.get(line) ?? []), diagnostic]);
  });

  const decorations: Range<Decoration>[] = [];
  lines.forEach((diagnostics, line) => {
    const { from, to } = state.doc.line(line);
    // The text after the caret would jump while typing
    if (state.selection.ranges.some((range) => range.from <= to && range.to >= from)) {
      return;
    }
    const { message, severity } = diagnostics.find((item) => item.severity === 'error') ?? diagnostics[0];
    const others = diagnostics.length > 1 ? ` (+${diagnostics.length - 1})` : '';
    decorations.push(Decoration.widget({
      widget: new ProblemWidget(message.split('\n', 1)[0] + others, severity),
      side: 1,
    }).range(to));
  });
  return Decoration.set(decorations, true);
};

export const isDiagnosticsUpdate = ({ transactions }: ViewUpdate) => transactions
  .some(({ effects }) => effects.some((effect) => effect.is(setDiagnosticsEffect)));

const lineMessages = ViewPlugin.define(({ state }) => ({
  decorations: getDecorations(state),
  update(update: ViewUpdate) {
    if (update.docChanged || update.selectionSet || isDiagnosticsUpdate(update)) {
      this.decorations = getDecorations(update.state);
    }
  },
}), { decorations: ({ decorations }) => decorations });

/** Makes the diagnostics visible without hovering: messages after the lines and gutter markers. */
export const problems = ({ getDiagnostics, onCountChange }: ProblemsParams) => [
  linter(({ state }) => getDiagnostics(state), { needsRefresh: isLintRefresh }),
  lineMessages,
  lintGutter(),
  EditorView.updateListener.of((update) => {
    if (isDiagnosticsUpdate(update)) {
      const diagnostics = getShownDiagnostics(update.state);
      onCountChange({
        errors: diagnostics.filter(({ diagnostic }) => diagnostic.severity === 'error').length,
        total: diagnostics.length,
      });
    }
  }),
];
