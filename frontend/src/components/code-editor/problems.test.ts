// @vitest-environment happy-dom
import { type Diagnostic, setDiagnostics } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { refreshLint } from './lint-refresh';
import { problems } from './problems';

describe('problems', () => {
  let view: EditorView;
  const onCountChange = vi.fn();
  const getDiagnostics = vi.fn((): Diagnostic[] => []);
  const getMessages = () => Array.from(view.dom.querySelectorAll('.codeEditor-problem'), (item) => item.textContent);
  const show = (diagnostics: Diagnostic[]) => view.dispatch(setDiagnostics(view.state, diagnostics));

  beforeEach(() => {
    vi.clearAllMocks();
    view = new EditorView({
      state: EditorState.create({ doc: 'one\ntwo\nthree', extensions: problems({ getDiagnostics, onCountChange }) }),
      parent: document.body,
    });
  });

  afterEach(() => {
    view.destroy();
  });

  test('shows one message per line, the error first', () => {
    show([
      { from: 4, to: 7, severity: 'warning', message: 'warning' },
      { from: 5, to: 7, severity: 'error', message: 'error\ndetails' },
      { from: 8, to: 9, severity: 'warning', message: 'other' },
    ]);
    expect(getMessages()).toEqual(['error (+1)', 'other']);
    expect(onCountChange).toHaveBeenLastCalledWith({ errors: 1, total: 3 });
  });

  test('hides the message on the line with the caret', () => {
    show([{ from: 4, to: 7, severity: 'error', message: 'error' }]);
    view.dispatch({ selection: { anchor: 5 } });
    expect(getMessages()).toEqual([]);
    view.dispatch({ selection: { anchor: 0 } });
    expect(getMessages()).toEqual(['error']);
  });

  test('clears everything with the diagnostics', () => {
    show([{ from: 4, to: 7, severity: 'error', message: 'error' }]);
    show([]);
    expect(getMessages()).toEqual([]);
    expect(onCountChange).toHaveBeenLastCalledWith({ errors: 0, total: 0 });
  });

  test('refreshLint() checks again at once, without an edit', async () => {
    vi.useFakeTimers();
    view.dispatch({ changes: { from: 0, insert: ' ' } });
    await vi.advanceTimersByTimeAsync(2000);
    expect(getMessages()).toEqual([]);
    getDiagnostics.mockReturnValueOnce([{ from: 5, to: 8, severity: 'error', message: 'late' }]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(getMessages()).toEqual([]);

    refreshLint(view);
    await vi.advanceTimersByTimeAsync(0);
    expect(getMessages()).toEqual(['late']);
    vi.useRealTimers();
  });
});
