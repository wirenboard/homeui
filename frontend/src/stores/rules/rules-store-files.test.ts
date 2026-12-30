import { editorProxyMock, mqttClientMock } from '@/test/mocks/services';
import { ruleDiagnosticsStore } from './diagnostics';
import RulesStore from './rules-store';

vi.mock('@/services', () => import('@/test/mocks/services'));

describe('RulesStore with the file types of wb-rules 4', () => {
  let store: RulesStore;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    editorProxyMock.hasMethod.mockResolvedValue(true);
    editorProxyMock.Save.mockImplementation(async ({ path }: { path: string }) => ({ path }));
    store = new RulesStore();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each(['a.js', 'a.ts', 'a.mjs', 'a.mts', 'a.cjs', 'a.cts'])('keeps the name %s', (name) => {
    expect(store.getValidRuleName(name)).toBe(name);
  });

  test('adds .js to a name without an extension of a rule', () => {
    expect(store.getValidRuleName('a')).toBe('a.js');
    expect(store.getValidRuleName('a.txt')).toBe('a.txt.js');
  });

  test('renaming keeps the language of the file', async () => {
    editorProxyMock.Rename.mockResolvedValue(undefined);
    const renamed = store.rename('old.ts', 'new');
    await vi.advanceTimersByTimeAsync(2000);
    await expect(renamed).resolves.toBe('new.ts');
    expect(editorProxyMock.Rename).toHaveBeenCalledWith({ path: 'old.ts', new_path: 'new.ts' });
  });

  test('copying keeps the language of the file', async () => {
    editorProxyMock.List.mockResolvedValue([{ virtualPath: 'a.ts', enabled: true }]);
    editorProxyMock.Load.mockResolvedValue({ content: 'let a: number;', enabled: true });
    await store.getList();
    const copied = store.copyRule('a.ts');
    await vi.advanceTimersByTimeAsync(5000);
    await copied;
    const { path } = editorProxyMock.Save.mock.calls[0][0];
    expect(path).toMatch(/^a.+\.ts$/);
    expect(editorProxyMock.ChangeState).toHaveBeenCalledWith({ path, state: false });
  });

  test('a new name is compared with the files of the same language', async () => {
    store.rule.initName = 'old.ts';
    editorProxyMock.List.mockResolvedValue([{ virtualPath: 'new.js' }]);
    await expect(store.checkIsNameUnique('new')).resolves.toBe(true);
    editorProxyMock.List.mockResolvedValue([{ virtualPath: 'new.ts' }]);
    await expect(store.checkIsNameUnique('new')).rejects.toThrow('file-exists');
  });

  test('wb-rules 2 gets only .js names', async () => {
    editorProxyMock.hasMethod.mockResolvedValue(false);
    editorProxyMock.Rename.mockResolvedValue(undefined);
    expect(await store.save({ name: 'a.ts', initName: '', content: '', enabled: true })).toBe('a.ts.js');
    expect(await store.save({ name: 'a.js', initName: '', content: '', enabled: true })).toBe('a.js');
    const renamed = store.rename('a.js', 'b.mjs');
    await vi.advanceTimersByTimeAsync(2000);
    await expect(renamed).resolves.toBe('b.mjs.js');
  });

  test('wb-rules 4 gets the name as it is', async () => {
    expect(await store.save({ name: 'a.ts', initName: '', content: '', enabled: true })).toBe('a.ts');
  });

  describe('messages of wb-rules', () => {
    const send = (topic: string, payload: string) => mqttClientMock.addStickySubscription.mock.calls
      .find(([pattern]) => pattern === topic || pattern === topic.replace(/[^/]+$/, '+'))[1]({ topic, payload });

    beforeEach(() => {
      store.subscribeRulesLogs();
      ruleDiagnosticsStore.open({ name: 'a.js', initName: 'a.js', content: 'x', enabled: true });
    });

    afterEach(() => {
      ruleDiagnosticsStore.close();
    });

    test('only errors get to the lines of the rule', () => {
      send('/wbrules/log/info', 'I\nat /etc/wb-rules/a.js:2:1');
      send('/wbrules/log/warning', 'W\nat /etc/wb-rules/a.js:3:1');
      send('/wbrules/log/error', 'E\nat /etc/wb-rules/a.js:4:1\n');
      expect(ruleDiagnosticsStore.report.runtimeErrors).toEqual([{ line: 4, message: 'E' }]);
    });

    test('a changed file is read again', () => {
      editorProxyMock.Load.mockResolvedValue({ content: 'y', enabled: true });
      send('/wbrules/updates/changed', 'a.js');
      expect(editorProxyMock.Load).toHaveBeenCalledWith({ path: 'a.js' });
    });

    test('nothing comes after the unsubscription', () => {
      store.unSubscribeRulesLogs();
      expect(mqttClientMock.unsubscribe.mock.calls.flat()).toEqual(['/wbrules/log/+', '/wbrules/updates/changed']);
    });
  });

  describe('error line', () => {
    const load = async (traceback: { name: string; line: number }[]) => {
      editorProxyMock.Load.mockResolvedValue({ content: '', enabled: true, error: { message: 'E', traceback } });
      await store.load('main.mjs');
      return store.rule.error.errorLine;
    };

    test('is the line of the open file, not of the module it imports', async () => {
      expect(await load([{ name: 'lib.mjs', line: 3 }, { name: 'main.mjs', line: 7 }])).toBe(7);
    });

    test('is absent when only the module is known', async () => {
      expect(await load([{ name: 'lib.mjs', line: 3 }])).toBeNull();
    });
  });
});
