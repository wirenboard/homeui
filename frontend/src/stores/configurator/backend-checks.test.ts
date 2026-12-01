import ConfiguratorStore, { ConfigInvalidError, ConfigVersionError, ConverterVersionError } from './configurator-store';

const answer = (status: number, body: unknown) => ({ ok: status === 200, status, json: async () => body });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ConfiguratorStore.load of a config the backend rejects', () => {
  it('throws ConfigInvalidError with the file path and the reason from the 422 answer', async () => {
    const reason = 'schema_version: 0.2 was expected';
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/status')) {
        return answer(200, { has_config: true, parses: true, path: '/p.json' });
      }
      if (url.endsWith('/config')) {
        return answer(422, { ok: false, error: reason, path: '/p.json' });
      }
      return answer(404, null);
    }));

    await expect(new ConfiguratorStore().load()).rejects.toEqual(new ConfigInvalidError('/p.json', reason));
  });
});

describe('ConfiguratorStore.checkConfig', () => {
  it('posts the file text to the converter check and throws its reason when the file is rejected', async () => {
    const reason = 'devices/0/module: is a required property';
    const fetchMock = vi.fn(async () => answer(400, { ok: false, error: reason }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(new ConfiguratorStore().checkConfig('{"devices": []}')).rejects.toThrow(reason);
    expect(fetchMock).toHaveBeenCalledWith('/converter-ext/config/check', expect.objectContaining({
      method: 'POST',
      body: '{"devices": []}',
    }));
  });

  it('passes when the converter accepts the file', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer(200, { ok: true })));

    await expect(new ConfiguratorStore().checkConfig('{}')).resolves.toBeUndefined();
  });
});

describe('ConfiguratorStore and the config version', () => {
  const stub = (status: object, config?: object) => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/status')) {
        return answer(200, { has_config: true, parses: true, path: '/p.json', ...status });
      }
      if (url.endsWith('/config')) {
        return answer(422, config);
      }
      return answer(404, null);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('marks a converter of another version as incompatible and does not fetch the config', async () => {
    const fetchMock = stub({ schema_version: '9.9' });
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toEqual(new ConverterVersionError('9.9'));
    expect(store.backendState).toBe('incompatible');
    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain('/converter-ext/config');
  });

  it('throws ConfigVersionError with both versions when the stored file is of another version', async () => {
    stub({}, { ok: false, code: 'version', version: '0.1', expected: '0.2', error: 'x', path: '/p.json' });

    await expect(new ConfiguratorStore().load()).rejects.toEqual(new ConfigVersionError('0.1', '0.2', '/p.json'));
  });

  it('throws ConfigVersionError when the converter rejects an imported file of another version', async () => {
    const rejected = { ok: false, code: 'version', version: '0.1', expected: '0.2' };
    vi.stubGlobal('fetch', vi.fn(async () => answer(400, rejected)));

    await expect(new ConfiguratorStore().checkConfig('{}')).rejects.toEqual(new ConfigVersionError('0.1', '0.2'));
  });
});

describe('ConfiguratorStore after the stored config failed to load', () => {
  it('marks the load as failed so the file is not overwritten, and an import lifts the mark', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('/status')
      ? answer(200, { has_config: true, parses: true, path: '/p.json' })
      : answer(422, { ok: false, code: 'version', version: '0.1', expected: '0.2', path: '/p.json' }))));
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toBeInstanceOf(ConfigVersionError);
    expect(store.isConfigLoadFailed).toBe(true);

    store.importConfig('{"schema_version": "0.2", "devices": []}');
    expect(store.isConfigLoadFailed).toBe(false);
  });
});
