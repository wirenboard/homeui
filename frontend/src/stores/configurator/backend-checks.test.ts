import ConfiguratorStore, { ConfigInvalidError } from './configurator-store';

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
