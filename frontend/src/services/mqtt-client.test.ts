import type { Mock } from 'vitest';
import type { mqttClient as mqttClientType } from './mqtt-client';

vi.stubGlobal('localStorage', (() => {
  const store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
  };
})());

// The real DOM only ever registers one listener (the mqttClient singleton is built once), so the
// stub mirrors that instead of accumulating a listener per re-imported module under test
let visibilityState: 'visible' | 'hidden' = 'visible';
let visibilityListener: (() => void) | null = null;
vi.stubGlobal('document', {
  get visibilityState() {
    return visibilityState;
  },
  addEventListener: (type: string, listener: () => void) => {
    if (type === 'visibilitychange') visibilityListener = listener;
  },
  removeEventListener: () => {},
});

function setVisibility(state: 'visible' | 'hidden') {
  visibilityState = state;
  visibilityListener?.();
}

describe('MqttClient', () => {
  let mqttClient: typeof mqttClientType;
  let mockClient: Record<string, ReturnType<typeof vi.fn>>;
  let mqttConnect: ReturnType<typeof vi.fn>;
  let loadLibrary: Mock<() => object>;

  beforeEach(async () => {
    vi.resetModules();

    mockClient = {
      on: vi.fn(),
      subscribe: vi.fn(),
      unsubscribe: vi.fn(),
      publish: vi.fn(),
      end: vi.fn(),
    };

    mqttConnect = vi.fn(() => mockClient);

    loadLibrary = vi.fn(() => ({ default: { connect: mqttConnect } }));

    vi.doMock('mqtt', () => loadLibrary());
    vi.doMock('@/stores/auth', () => ({
      authStore: { checkAuth: vi.fn(() => Promise.resolve()), isAuthenticated: true },
    }));
    vi.doMock('@/stores/ui', () => ({
      uiStore: { setIsConnected: vi.fn(), setIsReconnecting: vi.fn() },
    }));

    mqttClient = (await import('./mqtt-client')).mqttClient;
  });

  afterEach(() => {
    // Stops any pending resume-watchdog retry: it's a real setTimeout (not under fake timers in
    // most tests here), and with pool: vmThreads an uncleared one fires mid-way through a later,
    // unrelated test file sharing the same worker.
    mqttClient.disconnect();
    vi.restoreAllMocks();
  });

  // Without a worker the client loads the library first
  async function connect(...args: Parameters<typeof mqttClient.connect>) {
    mqttClient.connect(...args);
    await vi.dynamicImportSettled();
  }

  async function triggerConnect() {
    await connect('http://localhost', 'test-id');
    const handler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
    handler();
  }

  function triggerRetainHack() {
    const msgHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'message')[1];
    msgHandler('/tmp/test-id/retain_hack', Buffer.from('1'), { qos: 2, retain: false });
  }

  function getMessageHandler() {
    return mockClient.on.mock.calls.find(([e]: [string]) => e === 'message')[1];
  }

  describe('connect', () => {
    test('creates mqtt connection with ws protocol', async () => {
      await connect('http://localhost:1883', 'my-client');
      expect(mqttConnect).toHaveBeenCalledWith(
        'ws://localhost:1883',
        expect.objectContaining({ clientId: 'my-client' }),
      );
    });

    test('converts https to wss', async () => {
      await connect('https://example.com', 'id');
      expect(mqttConnect).toHaveBeenCalledWith('wss://example.com', expect.anything());
    });

    test('passes auth credentials when provided', async () => {
      await connect('http://localhost', 'id', 'user', 'pass');
      expect(mqttConnect).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ username: 'user', password: 'pass' }),
      );
    });

    test('ends previous client on reconnect', async () => {
      await connect('http://localhost', 'id1');
      await connect('http://localhost', 'id2');
      expect(mockClient.end).toHaveBeenCalledWith(true);
    });

    test('registers event handlers', async () => {
      await connect('http://localhost', 'id');
      const events = mockClient.on.mock.calls.map(([e]: [string]) => e);
      expect(events).toContain('connect');
      expect(events).toContain('message');
      expect(events).toContain('close');
      expect(events).toContain('reconnect');
    });
  });

  describe('loading of the library', () => {
    let worker: Record<'postMessage' | 'terminate', Mock> & Partial<Record<'onerror' | 'onmessage', Function>>;
    const createWorker = vi.fn();

    function stubWorker() {
      vi.stubGlobal('window', {});
      vi.stubGlobal('Worker', function () {
        createWorker();
        worker = { postMessage: vi.fn(), terminate: vi.fn() };
        return worker;
      });
    }

    beforeEach(() => {
      createWorker.mockClear();
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.stubGlobal('window', undefined);
      vi.stubGlobal('Worker', undefined);
      vi.useRealTimers();
    });

    test('happens only after the worker fails', async () => {
      stubWorker();
      await connect('http://localhost', 'id');
      expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'connect' }));
      expect(loadLibrary).not.toHaveBeenCalled();

      worker.onerror({ message: 'failed' });
      expect(mqttClient.isLoadingLibrary).toBe(true);
      await vi.dynamicImportSettled();
      expect(mqttClient.isLoadingLibrary).toBe(false);
      expect(worker.terminate).toHaveBeenCalled();
      expect(mqttConnect).toHaveBeenCalledWith('ws://localhost', expect.objectContaining({ clientId: 'id' }));
    });

    test('does not end with a connection after disconnect()', async () => {
      mqttClient.connect('http://localhost', 'id');
      mqttClient.disconnect();
      await vi.dynamicImportSettled();
      expect(loadLibrary).toHaveBeenCalled();
      expect(mqttConnect).not.toHaveBeenCalled();
    });

    test('does not end with a second connection after another connect()', async () => {
      mqttClient.connect('http://localhost', 'id1');
      stubWorker();
      await connect('http://localhost', 'id2');
      expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ clientId: 'id2' }));
      expect(loadLibrary).toHaveBeenCalled();
      expect(mqttConnect).not.toHaveBeenCalled();
    });

    test('ends with a connection when the previous one reports its close meanwhile', async () => {
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      mqttClient.reconnect('http://new-host');
      closeHandler();
      await vi.dynamicImportSettled();
      expect(mqttConnect).toHaveBeenLastCalledWith('ws://new-host', expect.anything());
    });

    test('takes the connection as lost when the worker fails in the middle of the work', async () => {
      stubWorker();
      const cb = vi.fn();
      mqttClient.addStickySubscription('/sticky', cb);
      await connect('http://localhost', 'id');
      worker.onmessage({ data: { type: 'connected' } });
      expect(mqttClient.isConnected()).toBe(true);

      worker.onerror({ message: 'out of memory' });
      expect(mqttClient.isConnected()).toBe(false);
      expect(() => mqttClient.send('/topic', '1')).not.toThrow();

      await vi.dynamicImportSettled();
      mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1]();
      expect(mockClient.subscribe).toHaveBeenCalledWith('/sticky');
    });

    describe('when it fails', () => {
      const reload = vi.fn();
      const flagsOnFailure: boolean[] = [];

      async function failToLoad(response: Promise<Partial<Response>>) {
        vi.spyOn(globalThis, 'fetch').mockReturnValue(response as Promise<Response>);
        mqttClient.connect('http://localhost', 'id');
        worker.onerror({});
        await vi.dynamicImportSettled();
      }

      beforeEach(() => {
        vi.useFakeTimers();
        stubWorker();
        reload.mockClear();
        vi.stubGlobal('location', { reload });
        flagsOnFailure.length = 0;
        loadLibrary.mockImplementation(() => {
          flagsOnFailure.push(mqttClient.isLoadingLibrary);
          throw new Error('Failed to fetch dynamically imported module');
        });
      });

      afterEach(() => {
        vi.stubGlobal('location', undefined);
      });

      test.each([
        ['there is no connection', () => Promise.reject(new TypeError('Failed to fetch'))],
        ['a proxy answers instead of the controller', () => Promise.resolve({ ok: false })],
      ])('starts again with a worker in 15 seconds if %s', async (_, response) => {
        await failToLoad(response());
        expect(flagsOnFailure).toEqual([true]);
        expect(mqttClient.isLoadingLibrary).toBe(false);

        await vi.advanceTimersByTimeAsync(14000);
        expect(createWorker).toHaveBeenCalledOnce();

        await vi.advanceTimersByTimeAsync(1000);
        expect(createWorker).toHaveBeenCalledTimes(2);
        expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'connect', clientId: 'id' }));
        expect(reload).not.toHaveBeenCalled();
      });

      test('reloads the page if the server responds: the files are gone after an update', async () => {
        await failToLoad(Promise.resolve({ ok: true }));
        await vi.advanceTimersByTimeAsync(0);
        expect(reload).toHaveBeenCalledOnce();
      });

      test('does nothing after disconnect()', async () => {
        let respond: (response: Partial<Response>) => void;
        await failToLoad(new Promise((resolve) => {
          respond = resolve;
        }));
        mqttClient.disconnect();
        respond({ ok: true });
        await vi.advanceTimersByTimeAsync(15000);
        expect(createWorker).toHaveBeenCalledOnce();
        expect(reload).not.toHaveBeenCalled();
      });
    });
  });

  describe('isConnected', () => {
    test('returns false before connect', () => {
      expect(mqttClient.isConnected()).toBe(false);
    });

    test('returns true after connect event', async () => {
      await triggerConnect();
      expect(mqttClient.isConnected()).toBe(true);
    });

    test('returns false after close event', async () => {
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      closeHandler();
      expect(mqttClient.isConnected()).toBe(false);
    });
  });

  describe('getID', () => {
    test('returns client ID set during connect', () => {
      mqttClient.connect('http://localhost', 'my-unique-id');
      expect(mqttClient.getID()).toBe('my-unique-id');
    });
  });

  describe('subscribe', () => {
    test('subscribes to topic and registers callback', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/test/topic', cb);
      expect(mockClient.subscribe).toHaveBeenCalledWith('/test/topic');
    });

    test('is no-op when disconnected', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mqttClient.subscribe('/test', vi.fn());
      expect(mockClient.subscribe).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('send', () => {
    test('publishes message with given params', async () => {
      await triggerConnect();
      mqttClient.send('/dest', 'payload', true, 2);
      expect(mockClient.publish).toHaveBeenCalledWith('/dest', 'payload', { qos: 2, retain: true });
    });

    test('defaults to qos 1 and retain true', async () => {
      await triggerConnect();
      mqttClient.send('/dest', 'data');
      expect(mockClient.publish).toHaveBeenCalledWith('/dest', 'data', { qos: 1, retain: true });
    });

    test('sends empty string for null payload', async () => {
      await triggerConnect();
      mqttClient.send('/dest', null);
      expect(mockClient.publish).toHaveBeenCalledWith('/dest', '', { qos: 1, retain: true });
    });

    test('is no-op when disconnected', () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mqttClient.send('/dest', 'data');
      expect(mockClient.publish).not.toHaveBeenCalled();
      spy.mockRestore();
    });
  });

  describe('message routing', () => {
    test('delivers to exact-match subscriber', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/devices/lamp/brightness', cb);

      getMessageHandler()('/devices/lamp/brightness', Buffer.from('100'), { qos: 0, retain: false });

      expect(cb).toHaveBeenCalledWith({
        topic: '/devices/lamp/brightness',
        payload: '100',
        qos: 0,
        retained: false,
      });
    });

    test('delivers to + wildcard subscriber', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/devices/+/controls/+', cb);

      getMessageHandler()('/devices/lamp/controls/brightness', Buffer.from('on'), { qos: 1, retain: true });

      expect(cb).toHaveBeenCalledWith(expect.objectContaining({
        topic: '/devices/lamp/controls/brightness',
        payload: 'on',
      }));
    });

    test('delivers to # wildcard subscriber', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/devices/#', cb);

      getMessageHandler()('/devices/lamp/controls/brightness', Buffer.from('x'), { qos: 0, retain: false });

      expect(cb).toHaveBeenCalled();
    });

    test('does not deliver to non-matching subscriber', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/other/topic', cb);

      getMessageHandler()('/devices/lamp', Buffer.from('x'), { qos: 0, retain: false });

      expect(cb).not.toHaveBeenCalled();
    });
  });

  describe('addStickySubscription', () => {
    test('subscribes immediately when connected', async () => {
      await triggerConnect();
      mqttClient.addStickySubscription('/sticky', vi.fn());
      expect(mockClient.subscribe).toHaveBeenCalledWith('/sticky');
    });

    test('re-subscribes on reconnect', async () => {
      const cb = vi.fn();
      mqttClient.addStickySubscription('/sticky', cb);

      await triggerConnect();
      expect(mockClient.subscribe).toHaveBeenCalledWith('/sticky');

      // Simulate disconnect
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      closeHandler();

      // Reconnect
      mockClient.subscribe.mockClear();
      mockClient.on.mockClear();
      await connect('http://localhost', 'test-id-2');
      const newConnectHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
      newConnectHandler();

      expect(mockClient.subscribe).toHaveBeenCalledWith('/sticky');
    });
  });

  describe('unsubscribe', () => {
    test('removes callbacks and unsubscribes from broker', async () => {
      await triggerConnect();
      const cb = vi.fn();
      mqttClient.subscribe('/topic', cb);

      mqttClient.unsubscribe('/topic');

      expect(mockClient.unsubscribe).toHaveBeenCalledWith('/topic');

      getMessageHandler()('/topic', Buffer.from('data'), { qos: 0, retain: false });
      expect(cb).not.toHaveBeenCalled();
    });

    test('removes from sticky subscriptions', async () => {
      const cb = vi.fn();
      mqttClient.addStickySubscription('/sticky-unsub', cb);
      mqttClient.unsubscribe('/sticky-unsub');

      // Reconnect — should NOT resubscribe removed topic
      mockClient.subscribe.mockClear();
      mockClient.on.mockClear();
      await connect('http://localhost', 'test-id-3');
      const handler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
      handler();

      const subscribedTopics = mockClient.subscribe.mock.calls.map(([t]: [string]) => t);
      expect(subscribedTopics).not.toContain('/sticky-unsub');
    });
  });

  describe('disconnect', () => {
    test('resets state and ends client', async () => {
      await triggerConnect();
      mqttClient.disconnect();

      expect(mqttClient.isConnected()).toBe(false);
      expect(mockClient.end).toHaveBeenCalledWith(true);
    });
  });

  describe('whenConnected', () => {
    test('resolves immediately when already connected', async () => {
      await triggerConnect();
      await expect(mqttClient.whenConnected()).resolves.toBeUndefined();
    });

    test('waits until connected', async () => {
      await connect('http://localhost', 'test-id');
      let resolved = false;
      mqttClient.whenConnected().then(() => {
        resolved = true;
      });

      await Promise.resolve();
      expect(resolved).toBe(false);

      const connectHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
      connectHandler();
      await Promise.resolve();
      expect(resolved).toBe(true);
    });
  });

  describe('whenReady', () => {
    test('resolves after retain hack message arrives', async () => {
      await triggerConnect();

      let resolved = false;
      mqttClient.whenReady().then(() => {
        resolved = true;
      });

      await Promise.resolve();

      triggerRetainHack();
      await Promise.resolve();
      expect(resolved).toBe(true);
    });
  });

  describe('timeout / cancel', () => {
    test('fires callback after delay once ready', async () => {
      vi.useFakeTimers();
      await triggerConnect();
      triggerRetainHack();

      const cb = vi.fn();
      mqttClient.timeout(cb, 500);

      await vi.advanceTimersByTimeAsync(500);
      expect(cb).toHaveBeenCalledOnce();

      vi.useRealTimers();
    });

    test('cancel prevents callback', async () => {
      vi.useFakeTimers();
      await triggerConnect();
      triggerRetainHack();

      const cb = vi.fn();
      const timer = mqttClient.timeout(cb, 500);
      mqttClient.cancel(timer);

      await vi.advanceTimersByTimeAsync(500);
      expect(cb).not.toHaveBeenCalled();

      vi.useRealTimers();
    });

    test('cancel is safe with undefined', () => {
      expect(() => mqttClient.cancel(undefined as any)).not.toThrow();
    });
  });

  describe('reconnect', () => {
    test('disconnects and connects with new client ID', async () => {
      await triggerConnect();
      mqttClient.reconnect('http://new-host', 'user', 'pass');
      await vi.dynamicImportSettled();

      expect(mockClient.end).toHaveBeenCalledWith(true);
      expect(mqttConnect).toHaveBeenCalledTimes(2);
      expect(mqttConnect.mock.calls[1][0]).toBe('ws://new-host');
      expect(mqttConnect.mock.calls[1][1]).toMatchObject({ username: 'user', password: 'pass' });
    });
  });

  describe('wake reconnect', () => {
    test('forces a reconnect when the page becomes visible while disconnected', async () => {
      mockClient.reconnect = vi.fn();
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      closeHandler();

      setVisibility('hidden');
      setVisibility('visible');

      expect(mockClient.reconnect).toHaveBeenCalledOnce();
    });

    test('does not force a reconnect when the connection is still up', async () => {
      mockClient.reconnect = vi.fn();
      await triggerConnect();

      setVisibility('hidden');
      setVisibility('visible');

      expect(mockClient.reconnect).not.toHaveBeenCalled();
    });

    test('does not restart an attempt already in flight', async () => {
      mockClient.reconnect = vi.fn();
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      closeHandler();

      setVisibility('hidden');
      setVisibility('visible');
      expect(mockClient.reconnect).toHaveBeenCalledOnce();

      const reconnectHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'reconnect')[1];
      reconnectHandler();

      setVisibility('hidden');
      setVisibility('visible');

      expect(mockClient.reconnect).toHaveBeenCalledOnce();
    });
  });

  describe('resume watchdog backoff', () => {
    test('retries on an increasing schedule capped at 15s while disconnected', async () => {
      vi.useFakeTimers();
      mockClient.reconnect = vi.fn();
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      closeHandler();

      vi.advanceTimersByTime(2000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(4000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(2);
      vi.advanceTimersByTime(8000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(3);
      vi.advanceTimersByTime(15000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(4);
      vi.advanceTimersByTime(15000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(5);

      vi.useRealTimers();
    });

    test('stops retrying once reconnected', async () => {
      vi.useFakeTimers();
      mockClient.reconnect = vi.fn();
      await triggerConnect();
      const closeHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
      closeHandler();

      vi.advanceTimersByTime(2000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(1);

      const connectHandler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
      connectHandler();

      vi.advanceTimersByTime(30000);
      expect(mockClient.reconnect).toHaveBeenCalledTimes(1);

      vi.useRealTimers();
    });
  });
});
