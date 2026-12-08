import { checkConfig } from './backend';
import ConfiguratorStore, { ConfigVersionError, ConverterVersionError } from './configurator-store';
import { respond, status, stubBackend } from './test-backend';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checkConfig', () => {
  it.each([
    ['its reason', { ok: false, error: 'devices/0/parts: is a required property' },
      new Error('devices/0/parts: is a required property')],
    ['ConfigVersionError for a file of another version',
      { ok: false, code: 'version', version: '0.1', expected: '0.2' }, new ConfigVersionError('0.1', '0.2')],
  ])('posts the file text to the converter check and throws %s when the file is rejected', async (
    _title, answer, error,
  ) => {
    stubBackend({ post: respond(answer, false, 400) });

    await expect(checkConfig('{"devices": []}')).rejects.toEqual(error);
    expect(fetch).toHaveBeenCalledWith('/converter-ext/config/check', expect.objectContaining({
      method: 'POST',
      body: '{"devices": []}',
    }));
  });
});

describe('ConfiguratorStore and the config version', () => {
  it('marks a converter of another version as incompatible and does not fetch the config', async () => {
    stubBackend({ status: [status({ schema_version: '9.9' })] });
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toEqual(new ConverterVersionError('9.9'));
    expect(store.backendState).toBe('incompatible');
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).not.toContain('/converter-ext/config');
  });

  it('throws ConfigVersionError for a stored file of another version and marks the load as failed '
    + 'so the file is not overwritten; an import lifts the mark', async () => {
    const config = { ok: false, code: 'version', version: '0.1', expected: '0.2', error: 'x', path: '/p.json' };
    stubBackend({ status: [status()], config: respond(config, false, 422) });
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toEqual(new ConfigVersionError('0.1', '0.2', '/p.json'));
    expect(store.isConfigLoadFailed).toBe(true);

    store.importConfig('{"schema_version": "0.2", "devices": []}');
    expect(store.isConfigLoadFailed).toBe(false);
  });

});
