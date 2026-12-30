// @vitest-environment happy-dom
import type { Diagnostic } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { act, renderHook } from '@testing-library/react';
import { consolePanelStore } from '@/stores/console-panel';
import { rulesStore } from '@/stores/rules';
import { ruleDiagnosticsStore } from '@/stores/rules/diagnostics';
import { loadLanguageService } from '@/stores/rules/load-language-service';
import { editorProxyMock } from '@/test/mocks/services';
import { ProblemsTab } from './problems-tab';
import { useRuleEditor } from './use-rule-editor';

vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('@/stores/rules/load-language-service', () => ({ loadLanguageService: vi.fn() }));
vi.mock('@/stores/devices', () => ({
  devicesStore: { cells: new Map(), filteredDevices: new Map(), filteredTopics: [], devices: new Map() },
}));

const CONTENT = 'let a;\nlet b;\nlet c;';
const IN_EDITOR: Diagnostic = {
  from: 0, to: 3, severity: 'warning', message: 'found in the editor',
};
const IN_BOTH: Diagnostic = { from: 7, to: 10, severity: 'error', message: 'found in both' };
const CHECK_RESULT = {
  status: 'ready',
  diags: [
    { line: 2, column: 1, severity: 'error', message: 'found in both' },
    { line: 3, column: 5, severity: 'error', message: 'found on the controller' },
  ],
};
const LOCAL_ROWS = ['1 found in the editor', '2 found in both'];
const CONTROLLER_ROW = '3 found on the controller';

describe('one problem is found in the editor and another by the Check request to the controller', () => {
  let view: EditorView;
  const setProblems = vi.spyOn(ProblemsTab.prototype, 'setProblems');
  const getRows = () => setProblems.mock.lastCall[0]
    .map(({ line, message }) => `${line} ${message}`);
  const wait = (time = 0) => act(() => vi.advanceTimersByTimeAsync(time));

  const open = async () => {
    act(() => {
      rulesStore.rule = { name: 'a.ts', initName: 'a.ts', content: CONTENT, enabled: true, error: null };
    });
    const hook = renderHook(() => useRuleEditor({ path: 'a.ts', fileName: 'a.ts', isLoaded: true }));
    await wait();
    view = new EditorView({ state: EditorState.create({ doc: CONTENT, extensions: hook.result.current.extensions }) });
    hook.result.current.setView(view);
    return hook;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.mocked(loadLanguageService).mockResolvedValue({
      extensions: [],
      completionSource: vi.fn(),
      getDiagnostics: () => [IN_EDITOR, IN_BOTH],
      setControlsRegistry: vi.fn(),
      reloadImports: vi.fn(),
    });
    editorProxyMock.hasMethod.mockResolvedValue(true);
  });

  afterEach(() => {
    view.destroy();
    vi.useRealTimers();
  });

  test('the editor shows its own while the controller checks, then adds only the new one', async () => {
    editorProxyMock.Check
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValueOnce({ status: 'pending' })
      .mockResolvedValue(CHECK_RESULT);
    const { result, unmount } = await open();
    await wait(1000);
    expect(getRows()).toEqual(LOCAL_ROWS);

    await wait(2000);
    expect(getRows()).toEqual([...LOCAL_ROWS, CONTROLLER_ROW]);
    expect(result.current.problemsCount).toEqual({ errors: 2, total: 3 });
    unmount();
    expect(consolePanelStore.tabs).toEqual([]);
  });

  test('an edit hides the one of the controller until the text is saved and checked again', async () => {
    editorProxyMock.Check.mockResolvedValue(CHECK_RESULT);
    const { unmount } = await open();
    await wait(2000);
    expect(getRows()).toContain(CONTROLLER_ROW);

    view.dispatch({ changes: { from: CONTENT.length, insert: ' ' } });
    await wait(2000);
    expect(getRows()).toEqual(LOCAL_ROWS);

    await act(() => ruleDiagnosticsStore.trackSave('a.ts', `${CONTENT} `, async () => ({ path: 'a.ts' })));
    await wait(2000);
    expect(getRows()).toEqual([...LOCAL_ROWS, CONTROLLER_ROW]);
    unmount();
  });
});
