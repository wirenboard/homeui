import { checkConfig } from './backend';
import ConfiguratorStore, { ConfigInvalidError, ConfigVersionError, ConverterVersionError } from './configurator-store';
import { respond, status } from './test-backend';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ConfiguratorStore.load of a config the backend rejects', () => {
  it('throws ConfigInvalidError with the file path and the reason from the 422 answer', async () => {
    const reason = 'schema_version: 0.2 was expected';
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/status')) {
        return status();
      }
      if (url.endsWith('/config')) {
        return respond({ ok: false, error: reason, path: '/p.json' }, false, 422);
      }
      return respond(null, false, 404);
    }));

    await expect(new ConfiguratorStore().load()).rejects.toEqual(new ConfigInvalidError('/p.json', reason));
  });
});

describe('checkConfig', () => {
  it('posts the file text to the converter check and throws its reason when the file is rejected', async () => {
    const reason = 'devices/0/parts: is a required property';
    const fetchMock = vi.fn(async () => respond({ ok: false, error: reason }, false, 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(checkConfig('{"devices": []}')).rejects.toThrow(reason);
    expect(fetchMock).toHaveBeenCalledWith('/converter-ext/config/check', expect.objectContaining({
      method: 'POST',
      body: '{"devices": []}',
    }));
  });

  it('passes when the converter accepts the file', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respond({ ok: true })));

    await expect(checkConfig('{}')).resolves.toBeUndefined();
  });
});

describe('ConfiguratorStore and the config version', () => {
  const stub = (extra: object, config?: object) => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/status')) {
        return status(extra);
      }
      if (url.endsWith('/config')) {
        return respond(config, false, 422);
      }
      return respond(null, false, 404);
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
    vi.stubGlobal('fetch', vi.fn(async () => respond(rejected, false, 400)));

    await expect(checkConfig('{}')).rejects.toEqual(new ConfigVersionError('0.1', '0.2'));
  });
});

describe('ConfiguratorStore after the stored config failed to load', () => {
  it('marks the load as failed so the file is not overwritten, and an import lifts the mark', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.endsWith('/status')
      ? status()
      : respond({ ok: false, code: 'version', version: '0.1', expected: '0.2', path: '/p.json' }, false, 422))));
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toBeInstanceOf(ConfigVersionError);
    expect(store.isConfigLoadFailed).toBe(true);

    store.importConfig('{"schema_version": "0.2", "devices": []}');
    expect(store.isConfigLoadFailed).toBe(false);
  });
});
