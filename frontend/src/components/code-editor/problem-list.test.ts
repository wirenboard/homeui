// @vitest-environment happy-dom
import { type Diagnostic, setDiagnostics } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView, runScopeHandlers } from '@codemirror/view';
import { goToProblem, problemList } from './problem-list';
import { problems } from './problems';
import type { Problem } from './types';

const ERROR: Diagnostic = { from: 4, to: 7, severity: 'error', message: 'error' };
const WARNING: Diagnostic = { from: 8, to: 13, severity: 'warning', message: 'warning' };

describe('problemList', () => {
  let view: EditorView;
  let list: Problem[];
  const onToggle = vi.fn();
  const onChange = (value: Problem[]) => {
    list = value;
  };
  const getLines = () => list.map(({ line, message }) => `${line} ${message}`);

  beforeEach(() => {
    vi.clearAllMocks();
    list = [];
    view = new EditorView({
      state: EditorState.create({
        doc: 'one\ntwo\nthree',
        extensions: [
          problems({ getDiagnostics: () => [], onCountChange: vi.fn() }),
          problemList({ onChange, onToggle }),
        ],
      }),
      parent: document.body,
    });
    view.dispatch(setDiagnostics(view.state, [WARNING, ERROR]));
  });

  afterEach(() => {
    view.destroy();
  });

  test('lists the problems from top to bottom', () => {
    expect(list).toEqual([
      { from: 4, line: 2, severity: 'error', message: 'error', isCurrent: false },
      { from: 8, line: 3, severity: 'warning', message: 'warning', isCurrent: false },
    ]);
  });

  test('the lines follow the text while it is edited, before the next check', () => {
    view.dispatch({ changes: { from: 0, insert: 'zero\n' } });
    expect(getLines()).toEqual(['3 error', '4 warning']);
  });

  test('goes to the place of the problem in the edited text and marks it as current', () => {
    view.dispatch({ changes: { from: 0, insert: 'zero\n' } });
    goToProblem(view, list[1]);
    expect(view.state.selection.main.head).toBe(13);
    expect(view.hasFocus).toBe(true);
    expect(list.map(({ isCurrent }) => isCurrent)).toEqual([false, true]);
  });

  test('keeps the on-screen keyboard closed on a touch device', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    goToProblem(view, list[0]);
    expect(view.state.selection.main.head).toBe(4);
    expect(view.hasFocus).toBe(false);
    vi.restoreAllMocks();
  });

  test('the shortcut toggles the list instead of the panel of CodeMirror', () => {
    const event = new KeyboardEvent('keydown', { key: 'M', code: 'KeyM', keyCode: 77, ctrlKey: true, shiftKey: true });
    expect(runScopeHandlers(view, event, 'editor')).toBe(true);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(view.dom.querySelector('.cm-panel-lint')).toBeNull();
  });
});
