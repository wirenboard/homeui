import { forceLinting } from '@codemirror/lint';
import { StateEffect } from '@codemirror/state';
import type { EditorView, ViewUpdate } from '@codemirror/view';

const lintRefreshEffect = StateEffect.define<null>();

export const isLintRefresh = ({ transactions }: ViewUpdate) => transactions
  .some(({ effects }) => effects.some((effect) => effect.is(lintRefreshEffect)));

/** Runs the linter of problems() when something other than the text has changed. */
export const refreshLint = (view: EditorView) => {
  // forceLinting() runs only a pass that is already scheduled, the effect schedules it
  view.dispatch({ effects: lintRefreshEffect.of(null) });
  forceLinting(view);
};
