import { editorProxyMock, mqttClientMock } from '@/test/mocks/services';
import type { RuleSaveData } from '../types';
import RuleDiagnosticsStore from './rule-diagnostics-store';

vi.mock('@/services', () => import('@/test/mocks/services'));

const DIAG = { line: 2, column: 1, severity: 'error', message: 'Bad type', code: 2322 };
const DISCONNECTED = { data: 'MqttConnectionError', message: 'MQTT client is not connected' };
const getPayload = (line: number, path = '/etc/wb-rules/a.js', text = 'TypeError: x') =>
  `${text}\nat ${path}:${line}:1`;

describe('RuleDiagnosticsStore', () => {
  let store: RuleDiagnosticsStore;

  const open = async (initName: string, content = 'x', errorLine?: number) => {
    store.open({
      initName, content, name: initName, enabled: true, error: errorLine ? { message: 'E\nat x', errorLine } : null,
    });
    await vi.advanceTimersByTimeAsync(0);
  };
  const save = async (path: string, content: string, data: Partial<RuleSaveData> = {}, onSave = () => {}) => {
    vi.advanceTimersByTime(10);
    await store.trackSave(path, content, async () => {
      onSave();
      return { path, ...data };
    });
    await vi.advanceTimersByTimeAsync(0);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    editorProxyMock.hasMethod.mockResolvedValue(true);
    editorProxyMock.Check.mockReset().mockResolvedValue({ status: 'ready', diags: [] });
    mqttClientMock.whenConnected.mockResolvedValue(undefined);
    store = new RuleDiagnosticsStore();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('check', () => {
    test('polls until the result is ready', async () => {
      editorProxyMock.Check
        .mockResolvedValueOnce({ status: 'pending', diags: [] })
        .mockResolvedValueOnce({ status: 'ready', diags: [DIAG] });

      await open('a.js');
      expect(store.report.checkDiagnostics).toEqual([]);
      await vi.advanceTimersByTimeAsync(1000);

      expect(store.report.checkDiagnostics).toEqual([DIAG]);
      await vi.advanceTimersByTimeAsync(10000);
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(2);
    });

    test('gives up when the check never finishes', async () => {
      editorProxyMock.Check.mockResolvedValue({ status: 'pending', diags: [] });
      await open('a.js');
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(40);
    });

    test('is not called without the method in wb-rules', async () => {
      editorProxyMock.hasMethod.mockResolvedValue(false);
      await open('a.js');
      await vi.advanceTimersByTimeAsync(5000);
      expect(editorProxyMock.Check).not.toHaveBeenCalled();
    });

    test('ignores a late result for the previous rule', async () => {
      let answer: (value: unknown) => void;
      editorProxyMock.Check.mockReturnValueOnce(new Promise((resolve) => {
        answer = resolve;
      }));
      await open('a.js');
      await open('b.js');
      answer({ status: 'ready', diags: [DIAG] });
      await vi.advanceTimersByTimeAsync(0);
      expect(store.report.checkDiagnostics).toEqual([]);
    });

    test('stops when the rule is closed', async () => {
      editorProxyMock.Check.mockResolvedValue({ status: 'pending', diags: [] });
      await open('a.js');
      store.close();
      await vi.advanceTimersByTimeAsync(60 * 1000);
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(1);
      expect(store.report).toEqual({ savedContent: null, loadError: null, checkDiagnostics: [], runtimeErrors: [] });
    });

    test('goes on after a lost connection', async () => {
      let connect: () => void;
      mqttClientMock.whenConnected.mockReturnValue(new Promise<void>((resolve) => {
        connect = resolve;
      }));
      editorProxyMock.Check
        .mockRejectedValueOnce(DISCONNECTED)
        .mockResolvedValueOnce({ status: 'ready', diags: [DIAG] });

      await open('a.js');
      await vi.advanceTimersByTimeAsync(5000);
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(1);
      connect();
      await vi.advanceTimersByTimeAsync(1000);
      expect(store.report.checkDiagnostics).toEqual([DIAG]);
    });

    test('stops at an error of the controller', async () => {
      editorProxyMock.Check.mockRejectedValue({ data: 'EditorError', message: 'no such file' });
      await open('a.js');
      await vi.advanceTimersByTimeAsync(5000);
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(1);
    });

    test('is repeated after a save', async () => {
      editorProxyMock.Check.mockResolvedValueOnce({ status: 'ready', diags: [DIAG] });
      await open('a.js');
      expect(store.report.checkDiagnostics).toEqual([DIAG]);

      await save('a.js', 'new');
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(2);
      expect(store.report).toMatchObject({ savedContent: 'new', checkDiagnostics: [] });
    });

    test('is not repeated when another rule is saved', async () => {
      await open('a.js');
      await save('b.js', 'new');
      expect(editorProxyMock.Check).toHaveBeenCalledTimes(1);
      expect(store.report.savedContent).toBe('x');
    });
  });

  describe('load error', () => {
    test('comes with the opened rule', async () => {
      await open('a.js', 'x', 3);
      expect(store.report.loadError).toEqual({ line: 3, message: 'E' });
    });

    test('is replaced by the result of a save', async () => {
      await open('a.js', 'x', 3);
      await save('a.js', 'new', { error: 'SyntaxError\nat y', traceback: [{ name: 'a.js', line: 5 }] });
      expect(store.report.loadError).toEqual({ line: 5, message: 'SyntaxError' });
      await save('a.js', 'newer');
      expect(store.report.loadError).toBeNull();
    });
  });

  describe('runtime errors', () => {
    test('are shown for the open rule only', async () => {
      store.recordError(getPayload(3));
      store.recordError(getPayload(4, '/etc/wb-rules/b.js'));
      store.recordError('no location');
      await open('a.js');
      expect(store.report.runtimeErrors).toEqual([{ line: 3, message: 'TypeError: x' }]);
    });

    test('point to the place in the rule when the error is in a module', async () => {
      store.recordError('E\nat /etc/wb-rules-modules/m.js:9:1 (f)\nat /etc/wb-rules/a.js:3:1');
      await open('a.js');
      expect(store.report.runtimeErrors).toEqual([{ line: 3, message: 'E' }]);
    });

    test('have only the last message of the line', async () => {
      await open('a.js');
      store.recordError(getPayload(3, undefined, 'first'));
      store.recordError(getPayload(3, undefined, 'second'));
      expect(store.report.runtimeErrors).toEqual([{ line: 3, message: 'second' }]);
    });

    test('are limited, the oldest one goes first', async () => {
      await open('a.js');
      for (let line = 1; line <= 200; line += 1) {
        store.recordError(getPayload(line));
      }
      store.recordError(getPayload(1));
      store.recordError(getPayload(201));
      const lines = store.report.runtimeErrors.map(({ line }) => line);
      expect(lines).toHaveLength(200);
      expect(lines).toContain(1);
      expect(lines).not.toContain(2);
    });
  });

  describe('runtime errors after a save', () => {
    test('are dropped, except the ones of the new version', async () => {
      await open('a.js', 'old');
      store.recordError(getPayload(3));
      await save('a.js', 'new', {}, () => {
        store.recordError(getPayload(5));
        void store.handleRuleChange('a.js');
      });
      expect(store.report).toMatchObject({
        savedContent: 'new', runtimeErrors: [{ line: 5, message: 'TypeError: x' }],
      });
      expect(editorProxyMock.Load).not.toHaveBeenCalled();
    });

    test('are dropped when the old version fails once more on a line that is changed', async () => {
      await open('a.js', 'a();\nb();');
      store.recordError(getPayload(2));
      await save('a.js', 'a();\nfixed();', {}, () => store.recordError(getPayload(2)));
      expect(store.report.runtimeErrors).toEqual([]);
    });

    test('stay when the same line is wrong again', async () => {
      await open('a.js', 'a();\nb();');
      store.recordError(getPayload(2));
      await save('a.js', 'c();\nb();', {}, () => store.recordError(getPayload(2)));
      expect(store.report.runtimeErrors).toHaveLength(1);
      await save('a.js', 'c();\nd();', {}, () => store.recordError(getPayload(2, undefined, 'Other')));
      expect(store.report.runtimeErrors).toEqual([{ line: 2, message: 'Other' }]);
    });

    test('stay as they were when the save fails', async () => {
      await open('a.js', 'old');
      store.recordError(getPayload(3));
      vi.advanceTimersByTime(10);
      await expect(store.trackSave('a.js', 'new', () => Promise.reject(new Error('fail')))).rejects.toThrow('fail');
      expect(store.report.savedContent).toBe('old');
      expect(store.report.runtimeErrors).toHaveLength(1);
    });
  });

  describe('a change outside the editor', () => {
    test('drops old errors and rereads the file with its load error', async () => {
      editorProxyMock.Load.mockResolvedValue({
        content: 'changed', enabled: true, error: { message: 'E', traceback: [{ name: 'a.js', line: 1 }] },
      });
      await open('a.js', 'old');
      store.recordError(getPayload(3));
      vi.advanceTimersByTime(5000);
      store.recordError(getPayload(6));

      await store.handleRuleChange('a.js');

      expect(store.report).toMatchObject({
        savedContent: 'changed',
        loadError: { line: 1, message: 'E' },
        runtimeErrors: [{ line: 6, message: 'TypeError: x' }],
      });
    });

    test('repeats the check, even if the text is the same', async () => {
      editorProxyMock.Load.mockResolvedValue({ content: 'x', enabled: true });
      editorProxyMock.Check.mockResolvedValueOnce({ status: 'ready', diags: [DIAG] });
      await open('a.js');
      await store.handleRuleChange('a.js');
      await vi.advanceTimersByTimeAsync(0);
      expect(store.report.checkDiagnostics).toEqual([]);
    });

    test('hides the diagnostics when the file cannot be read', async () => {
      editorProxyMock.Load.mockRejectedValue(new Error('fail'));
      await open('a.js');
      await store.handleRuleChange('a.js');
      expect(store.report.savedContent).toBeNull();
    });

    test('does not touch the open rule when it is about another one', async () => {
      await open('a.js');
      await store.handleRuleChange('b.js');
      expect(editorProxyMock.Load).not.toHaveBeenCalled();
    });

    test('does not affect the rule opened while the file was being read', async () => {
      let answer: (value: unknown) => void;
      editorProxyMock.Load.mockReturnValue(new Promise((resolve) => {
        answer = resolve;
      }));
      await open('a.js');
      const handled = store.handleRuleChange('a.js');
      await open('b.js', 'text of b');
      answer({ content: 'text of a', enabled: true });
      await handled;
      expect(store.report.savedContent).toBe('text of b');
    });
  });

  test('the revision grows with every change of a rule file', async () => {
    await open('a.js');
    await store.handleRuleChange('lib.js');
    expect(store.revision).toBe(1);
    await save('a.js', 'new');
    expect(store.revision).toBe(2);
  });
});
