// @vitest-environment happy-dom
import { CompletionContext, type CompletionSource } from '@codemirror/autocomplete';
import { type Diagnostic, diagnosticCount, forEachDiagnostic } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { act, renderHook } from '@testing-library/react';
import { observable, runInAction } from 'mobx';
import { rulesStore } from '@/stores/rules';
import { ruleDiagnosticsStore } from '@/stores/rules/diagnostics';
import type { LanguageServiceParams } from '@/stores/rules/language-service/types';
import { loadLanguageService } from '@/stores/rules/load-language-service';
import type { Rule } from '@/stores/rules/types';
import { editorProxyMock } from '@/test/mocks/services';
import { useRuleEditor } from './use-rule-editor';

const { cells } = vi.hoisted(() => ({ cells: { current: new Map() } }));

vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('@/stores/rules/load-language-service', () => ({ loadLanguageService: vi.fn() }));
vi.mock('@/stores/devices', () => ({
  devicesStore: {
    get cells() {
      return cells.current;
    },
    filteredDevices: new Map(),
    filteredTopics: [],
    devices: new Map(),
  },
}));

const LOCAL: Diagnostic = { from: 0, to: 3, severity: 'warning', message: 'local' };
const RUNTIME_ERROR = 'ReferenceError: b is not defined\nat /etc/wb-rules/a.js:2:1';

describe('useRuleEditor', () => {
  let view: EditorView;
  const service = {
    extensions: [],
    completionSource: vi.fn(),
    getDiagnostics: vi.fn((): Diagnostic[] => []),
    setControlsRegistry: vi.fn(),
    reloadImports: vi.fn(),
  };

  const wait = (time = 0) => act(() => vi.advanceTimersByTimeAsync(time));
  const getMessages = () => {
    const messages: string[] = [];
    forEachDiagnostic(view.state, ({ message }) => messages.push(message));
    return messages;
  };

  // The first pass of the linter is over, so a new diagnostic needs a refresh
  const open = async (path: string, content: string, error: Rule['error'] = null) => {
    act(() => {
      rulesStore.rule = { name: path, initName: path, content, enabled: true, error };
    });
    const hook = renderHook((props) => useRuleEditor(props), {
      initialProps: { path, fileName: path, isLoaded: true },
    });
    await wait();
    view = new EditorView({ state: EditorState.create({ doc: content, extensions: hook.result.current.extensions }) });
    hook.result.current.setView(view);
    await wait(2000);
    return hook;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.mocked(loadLanguageService).mockResolvedValue(service);
    editorProxyMock.hasMethod.mockResolvedValue(false);
    service.getDiagnostics.mockReturnValue([]);
    cells.current = observable.map();
  });

  afterEach(() => {
    view?.destroy();
    vi.useRealTimers();
  });

  describe('without the language service, as with wb-rules 2', () => {
    beforeEach(() => {
      vi.mocked(loadLanguageService).mockResolvedValue(null);
    });

    test('suggests snippets', async () => {
      const { unmount } = await open('a.js', 'defineR');
      const results = await Promise.all(view.state.languageDataAt<CompletionSource>('autocomplete', 7)
        .map((source) => source(new CompletionContext(view.state, 7, true))));
      expect(results.flatMap((result) => result?.options.map(({ label }) => label) ?? [])).toContain('defineRule');
      unmount();
    });

    test('shows a runtime error as soon as it happens and forgets it with the rule', async () => {
      const { result, unmount } = await open('a.js', 'let a;\nb();');
      expect(diagnosticCount(view.state)).toBe(0);
      act(() => ruleDiagnosticsStore.recordError(RUNTIME_ERROR));
      await wait(500);
      expect(getMessages()).toEqual(['ReferenceError: b is not defined']);
      expect(result.current.problemsCount).toEqual({ errors: 1, total: 1 });
      unmount();
      expect(ruleDiagnosticsStore.report.savedContent).toBeNull();
    });

    test('shows the load error at its line', async () => {
      const { unmount } = await open('broken.js', 'let a;\nb(;', { message: 'SyntaxError\nat x', errorLine: 2 });
      expect(getMessages()).toEqual(['SyntaxError']);
      unmount();
    });
  });

  test('shows the local diagnostics once, together with the ones of the controller', async () => {
    service.getDiagnostics.mockReturnValue([LOCAL]);
    editorProxyMock.hasMethod.mockResolvedValue(true);
    const check = { line: 1, column: 1, severity: 'warning' };
    editorProxyMock.Check.mockResolvedValue({
      status: 'ready', diags: [{ ...check, message: 'local' }, { ...check, message: 'from the controller' }],
    });
    const { unmount } = await open('a.js', 'let a;');
    expect(getMessages().sort()).toEqual(['from the controller', 'local']);
    unmount();
  });

  test('suggests what the language service knows', async () => {
    service.completionSource.mockResolvedValue({ from: 0, options: [{ label: 'fromTypes' }] });
    const { unmount } = await open('a.js', 'fro');
    const results = await Promise.all(view.state.languageDataAt<CompletionSource>('autocomplete', 3)
      .map((source) => source(new CompletionContext(view.state, 3, true))));
    expect(results.flatMap((result) => result?.options.map(({ label }) => label) ?? [])).toContain('fromTypes');
    unmount();
  });

  test('gives the current controls to the language service', async () => {
    runInAction(() => cells.current.set('a/b', { id: 'a/b', declaredType: 'switch', isSystem: false }));
    const { unmount } = await open('a.js', 'let a;');
    expect(service.setControlsRegistry).toHaveBeenLastCalledWith(expect.stringContaining('"a/b": "switch"'));
    runInAction(() => cells.current.set('c/d', { id: 'c/d', declaredType: 'text', isSystem: false }));
    await wait(1500);
    expect(service.setControlsRegistry).toHaveBeenLastCalledWith(expect.stringContaining('"c/d": "text"'));
    unmount();
  });

  test('checks the text again when the imports change', async () => {
    const { unmount } = await open('a.js', 'let a;');
    service.getDiagnostics.mockReturnValue([LOCAL]);
    const [[{ onImportsChange }]] = vi.mocked(loadLanguageService).mock.calls as [[LanguageServiceParams]];
    act(() => onImportsChange());
    await wait();
    expect(getMessages()).toEqual(['local']);
    unmount();
  });

  test('reads the imports again when any rule file changes', async () => {
    const { unmount } = await open('a.js', 'let a;');
    expect(service.reloadImports).not.toHaveBeenCalled();
    await act(() => ruleDiagnosticsStore.handleRuleChange('lib.js'));
    expect(service.reloadImports).toHaveBeenCalledTimes(1);
    unmount();
  });

  test('waits until the rule is loaded', async () => {
    const { rerender, unmount } = renderHook((props) => useRuleEditor(props), {
      initialProps: { path: 'b.js', fileName: 'a.js', isLoaded: false },
    });
    await wait(1000);
    expect(loadLanguageService).not.toHaveBeenCalled();
    expect(ruleDiagnosticsStore.path).toBe('');

    act(() => {
      rulesStore.rule = { name: 'b.js', initName: 'b.js', content: 'text of b', enabled: true };
    });
    rerender({ path: 'b.js', fileName: 'b.js', isLoaded: true });
    await wait();
    expect(loadLanguageService).toHaveBeenCalledWith(expect.objectContaining({ path: 'b.js' }));
    expect(ruleDiagnosticsStore.report.savedContent).toBe('text of b');
    unmount();
  });

  test('a new rule changes the service only with the language, not with every letter of the name', async () => {
    const { rerender, unmount } = renderHook((props) => useRuleEditor(props), {
      initialProps: { path: '', fileName: '', isLoaded: true },
    });
    for (const fileName of ['a', 'ab', 'ab.ts', 'abc.ts']) {
      rerender({ path: '', fileName, isLoaded: true });
      await wait();
    }
    expect(vi.mocked(loadLanguageService).mock.calls.map(([{ path }]) => path)).toEqual(['new.js', 'new.ts']);
    expect(ruleDiagnosticsStore.path).toBe('');
    unmount();
  });
});
