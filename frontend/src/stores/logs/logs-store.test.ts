// @vitest-environment happy-dom
vi.mock('@/services', () => import('@/test/mocks/services'));

import { logsProxyMock, mqttClientMock } from '@/test/mocks/services';
import LogsStore from './logs-store';
import type { LoadLogsResult, Log } from './types';

function makeLog(overrides: Partial<Log> = {}): Log {
  return {
    time: 1700000000000,
    level: 6,
    msg: 'Test',
    service: 'svc',
    cursor: 'c1',
    ...overrides,
  } as Log;
}

function makeResult(logs: Log[], overrides: Partial<LoadLogsResult> = {}): LoadLogsResult {
  return { logs, complete: true, ...overrides };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('LogsStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mqttClientMock.whenReady.mockResolvedValue(undefined);
  });

  test('initializes with empty state', () => {
    const store = new LogsStore();
    expect(store.logs).toEqual([]);
    expect(store.services).toEqual([]);
    expect(store.boots).toEqual([]);
    expect(store.isLoading).toBe(false);
  });

  describe('loadServicesAndBoots', () => {
    test('populates services and boots', async () => {
      logsProxyMock.List.mockResolvedValue({
        services: ['svc-a', 'svc-b'],
        boots: [{ hash: 'h1', start: 1700000000 }],
      });
      const store = new LogsStore();
      await store.loadServicesAndBoots();
      expect(store.services).toEqual(['svc-a', 'svc-b']);
      expect(store.boots).toHaveLength(1);
      expect(store.boots[0].hash).toBe('h1');
    });

    test('waits for mqtt connection', async () => {
      logsProxyMock.List.mockResolvedValue({ services: [], boots: [] });
      const store = new LogsStore();
      await store.loadServicesAndBoots();
      expect(mqttClientMock.whenReady).toHaveBeenCalled();
    });

    test('propagates error', async () => {
      logsProxyMock.List.mockRejectedValue(new Error('net'));
      const store = new LogsStore();
      await expect(store.loadServicesAndBoots()).rejects.toThrow('net');
    });
  });

  describe('loadLogs', () => {
    test('replaces logs on filter change', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'a' }), makeLog({ msg: 'b' })]));
      const store = new LogsStore();
      const hasMore = await store.loadLogs({}, true);
      expect(store.logs).toHaveLength(2);
      expect(hasMore).toBe(true);
    });

    test('returns false for empty filter result', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([]));
      const store = new LogsStore();
      expect(await store.loadLogs({}, true)).toBe(false);
    });

    test('reverses log order', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'first' }), makeLog({ msg: 'second' })]));
      const store = new LogsStore();
      await store.loadLogs({}, true);
      expect(store.logs[0].msg).toBe('second');
      expect(store.logs[1].msg).toBe('first');
    });

    test('prepends older logs for backward cursor', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'A' })]));
      const store = new LogsStore();
      await store.loadLogs({}, true);

      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'C' })]));
      const hasMore = await store.loadLogs({ cursor: { direction: 'backward', id: 'c1' } });
      expect(store.logs[0].msg).toBe('C');
      expect(store.logs).toHaveLength(2);
      expect(hasMore).toBe(true);
    });

    test('returns false for backward with no new logs', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'A' })]));
      const store = new LogsStore();
      await store.loadLogs({}, true);

      logsProxyMock.Load.mockResolvedValue(makeResult([]));
      const hasMore = await store.loadLogs({ cursor: { direction: 'backward', id: 'c1' } });
      expect(hasMore).toBe(false);
    });

    test('appends newer logs for forward cursor', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'A' })]));
      const store = new LogsStore();
      await store.loadLogs({}, true);

      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog({ msg: 'B' })]));
      await store.loadLogs({ cursor: { direction: 'forward', id: 'c1' } });
      expect(store.logs).toHaveLength(2);
      expect(store.logs.at(-1)!.msg).toBe('B');
    });

    test('passes limit and timeout to proxy', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([]));
      const store = new LogsStore();
      await store.loadLogs({ service: 'x' }, true);
      expect(logsProxyMock.Load).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50, timeout: 2000, service: 'x' }),
      );
    });

    test('sets isLoading during load', async () => {
      let resolveLoad!: (v: any) => void;
      logsProxyMock.Load.mockReturnValue(new Promise((r) => {
        resolveLoad = r;
      }));
      const store = new LogsStore();
      const promise = store.loadLogs({}, true);
      expect(store.isLoading).toBe(true);
      resolveLoad(makeResult([]));
      await promise;
      expect(store.isLoading).toBe(false);
    });

    test('resets isLoading on error', async () => {
      logsProxyMock.Load.mockRejectedValue(new Error('fail'));
      const store = new LogsStore();
      await expect(store.loadLogs({}, true)).rejects.toThrow();
      expect(store.isLoading).toBe(false);
    });

    test('cancels previous load if already loading', async () => {
      vi.useFakeTimers();
      logsProxyMock.CancelLoad.mockResolvedValue(undefined);
      logsProxyMock.Load.mockResolvedValue(makeResult([]));
      const store = new LogsStore();
      store.isLoading = true;
      const promise = store.loadLogs({}, true);
      await vi.advanceTimersByTimeAsync(1000);
      await promise;
      expect(logsProxyMock.CancelLoad).toHaveBeenCalled();
      vi.useRealTimers();
    });
  });

  describe('search in steps', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    test('an incomplete step is continued from its end with the remaining limit until complete', async () => {
      const incomplete = { complete: false, start: 's1', end: 'e1', time: 1000 };
      logsProxyMock.Load
        .mockResolvedValueOnce(makeResult([makeLog({ msg: 'newer' })], incomplete))
        .mockResolvedValueOnce(makeResult([makeLog({ msg: 'older' })], { start: 's2', end: 'e2', time: 500 }));
      const store = new LogsStore();

      const hasMore = await store.loadLogs({ pattern: 'x' }, true);

      expect(logsProxyMock.Load).toHaveBeenCalledTimes(2);
      expect(logsProxyMock.Load).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ pattern: 'x', cursor: undefined, limit: 50, timeout: 2000 }),
      );
      expect(logsProxyMock.Load).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ pattern: 'x', cursor: { direction: 'backward', id: 'e1' }, limit: 49 }),
      );
      expect(store.logs.map((log) => log.msg)).toEqual(['older', 'newer']);
      expect(hasMore).toBe(true);
    });

    test('searchedUntil shows the time of the last step while the search goes on and is cleared after it', async () => {
      const secondStep = deferred<LoadLogsResult>();
      logsProxyMock.Load
        .mockResolvedValueOnce(makeResult([], { complete: false, start: 's1', end: 'e1', time: 1000 }))
        .mockReturnValueOnce(secondStep.promise);
      const store = new LogsStore();

      const promise = store.loadLogs({ pattern: 'x' }, true);
      await vi.waitFor(() => expect(logsProxyMock.Load).toHaveBeenCalledTimes(2));
      expect(store.searchedUntil).toBe(1000);
      expect(store.isLoading).toBe(true);

      secondStep.resolve(makeResult([], { start: 's2', end: 'e2', time: 500 }));
      expect(await promise).toBe(false);
      expect(store.searchedUntil).toBeNull();
      expect(store.isLoading).toBe(false);
    });

    test('after the first search newer logs are loaded from its start and older ones from its end', async () => {
      logsProxyMock.Load.mockResolvedValueOnce(makeResult([makeLog()], { start: 's1', end: 'e1', time: 1000 }));
      const store = new LogsStore();
      await store.loadLogs({}, true);

      logsProxyMock.Load.mockResolvedValueOnce(makeResult([], { start: 's2', end: 'e2', time: 2000 }));
      await store.loadLogs({ cursor: { direction: 'forward' } });
      expect(logsProxyMock.Load).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: { direction: 'forward', id: 's1' } }),
      );

      logsProxyMock.Load.mockResolvedValueOnce(makeResult([]));
      await store.loadLogs({ cursor: { direction: 'backward' } });
      expect(logsProxyMock.Load).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: { direction: 'backward', id: 'e1' } }),
      );
    });

    test('a forward load with nothing new keeps the forward cursor', async () => {
      logsProxyMock.Load.mockResolvedValueOnce(makeResult([makeLog()], { start: 's1', end: 'e1' }));
      const store = new LogsStore();
      await store.loadLogs({}, true);

      logsProxyMock.Load.mockResolvedValueOnce(makeResult([]));
      await store.loadLogs({ cursor: { direction: 'forward' } });
      logsProxyMock.Load.mockResolvedValueOnce(makeResult([]));
      await store.loadLogs({ cursor: { direction: 'forward' } });

      expect(logsProxyMock.Load).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: { direction: 'forward', id: 's1' } }),
      );
    });

    test('a newer load stops the running search, which neither continues nor applies its step', async () => {
      vi.useFakeTimers();
      logsProxyMock.CancelLoad.mockResolvedValue(undefined);
      const oldSearchStep = deferred<LoadLogsResult>();
      logsProxyMock.Load
        .mockReturnValueOnce(oldSearchStep.promise)
        .mockResolvedValueOnce(makeResult([makeLog({ msg: 'new filter' })]));
      const store = new LogsStore();

      const oldSearch = store.loadLogs({ pattern: 'old' }, true);
      await vi.advanceTimersByTimeAsync(0);
      const newSearch = store.loadLogs({ pattern: 'new' }, true);
      oldSearchStep.resolve(
        makeResult([makeLog({ msg: 'old filter' })], { complete: false, start: 's1', end: 'e1', time: 1000 }),
      );
      await vi.advanceTimersByTimeAsync(1000);

      expect(await oldSearch).toBe(true);
      expect(await newSearch).toBe(true);
      expect(logsProxyMock.CancelLoad).toHaveBeenCalled();
      expect(logsProxyMock.Load).toHaveBeenCalledTimes(2);
      expect(logsProxyMock.Load).toHaveBeenLastCalledWith(expect.objectContaining({ pattern: 'new' }));
      expect(store.logs.map((log) => log.msg)).toEqual(['new filter']);
      expect(store.isLoading).toBe(false);
    });

    test('a failed CancelLoad does not stop the new load', async () => {
      logsProxyMock.CancelLoad.mockRejectedValue({ data: 'MqttConnectionError' });
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog()]));
      const store = new LogsStore();
      store.isLoading = true;

      expect(await store.loadLogs({}, true)).toBe(true);
      expect(logsProxyMock.Load).toHaveBeenCalled();
      expect(store.isLoading).toBe(false);
    });

    test('an RPC timeout cancels the search on the service and is passed on', async () => {
      logsProxyMock.CancelLoad.mockResolvedValue(undefined);
      logsProxyMock.Load.mockRejectedValue({ data: 'MqttTimeoutError', message: 'MQTT RPC request timed out' });
      const store = new LogsStore();

      await expect(store.loadLogs({}, true)).rejects.toEqual(expect.objectContaining({ data: 'MqttTimeoutError' }));
      expect(logsProxyMock.CancelLoad).toHaveBeenCalled();
      expect(store.isLoading).toBe(false);
    });
  });

  describe('cancelLoadLogs', () => {
    test('calls CancelLoad on proxy', async () => {
      vi.useFakeTimers();
      logsProxyMock.CancelLoad.mockResolvedValue(undefined);
      const store = new LogsStore();
      const promise = store.cancelLoadLogs();
      await vi.advanceTimersByTimeAsync(1000);
      await promise;
      expect(logsProxyMock.CancelLoad).toHaveBeenCalled();
      vi.useRealTimers();
    });
  });

  describe('clearLogs', () => {
    test('empties logs array', async () => {
      logsProxyMock.Load.mockResolvedValue(makeResult([makeLog()]));
      const store = new LogsStore();
      await store.loadLogs({}, true);
      expect(store.logs).toHaveLength(1);
      store.clearLogs();
      expect(store.logs).toEqual([]);
    });

    test('forgets the search cursors', async () => {
      logsProxyMock.Load.mockResolvedValueOnce(makeResult([makeLog()], { start: 's1', end: 'e1' }));
      const store = new LogsStore();
      await store.loadLogs({}, true);
      store.clearLogs();

      logsProxyMock.Load.mockResolvedValueOnce(makeResult([]));
      await store.loadLogs({ cursor: { direction: 'backward' } });
      expect(logsProxyMock.Load).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: { direction: 'backward', id: undefined } }),
      );
    });
  });
});
