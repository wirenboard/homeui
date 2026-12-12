let onMessage: ((e: MessageEvent) => void) | undefined;

describe('mqtt-worker forceReconnect', () => {
  let mockClient: Record<string, ReturnType<typeof vi.fn>>;
  let mqttConnect: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.resetModules();

    mockClient = {
      on: vi.fn(),
      subscribe: vi.fn(),
      unsubscribe: vi.fn(),
      publish: vi.fn(),
      end: vi.fn(),
      reconnect: vi.fn(),
    };
    mqttConnect = vi.fn(() => mockClient);
    vi.doMock('mqtt', () => ({ default: { connect: mqttConnect } }));

    vi.stubGlobal('self', { postMessage: vi.fn(), onmessage: null });

    await import('./mqtt-worker');
    onMessage = (globalThis as any).self.onmessage;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function connect() {
    onMessage!({ data: { type: 'connect', url: 'http://localhost', clientId: 'id' } } as MessageEvent);
  }

  function triggerConnected() {
    const handler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'connect')[1];
    handler();
  }

  function triggerClose() {
    const handler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'close')[1];
    handler();
  }

  function triggerReconnecting() {
    const handler = mockClient.on.mock.calls.find(([e]: [string]) => e === 'reconnect')[1];
    handler();
  }

  test('reconnects immediately when the socket already closed', () => {
    connect();
    triggerConnected();
    triggerClose();

    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);

    expect(mockClient.reconnect).toHaveBeenCalledOnce();
  });

  test('does not force a reconnect when the connection is still up', () => {
    connect();
    triggerConnected();

    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);

    expect(mockClient.reconnect).not.toHaveBeenCalled();
  });

  test('does not restart an attempt already in flight (visibilitychange/focus/pageshow can all fire at once)', () => {
    connect();
    triggerConnected();
    triggerClose();
    triggerReconnecting();

    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);
    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);
    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);

    expect(mockClient.reconnect).not.toHaveBeenCalled();
  });

  test('allows reconnecting again once the in-flight attempt completes', () => {
    connect();
    triggerConnected();
    triggerClose();
    triggerReconnecting();

    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);
    expect(mockClient.reconnect).not.toHaveBeenCalled();

    triggerClose();
    onMessage!({ data: { type: 'forceReconnect' } } as MessageEvent);

    expect(mockClient.reconnect).toHaveBeenCalledOnce();
  });
});
