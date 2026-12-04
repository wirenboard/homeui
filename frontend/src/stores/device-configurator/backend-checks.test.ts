import { checkConfig } from './backend';
import ConfiguratorStore, { ConfigInvalidError, ConfigVersionError, ConverterVersionError } from './configurator-store';
import { respond, status, stubBackend } from './test-backend';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ConfiguratorStore.load of a config the backend rejects', () => {
  it('throws ConfigInvalidError with the file path and the reason from the 422 answer', async () => {
    const reason = 'schema_version: 0.2 was expected';
    stubBackend({ status: [status()], config: respond({ ok: false, error: reason, path: '/p.json' }, false, 422) });

    await expect(new ConfiguratorStore().load()).rejects.toEqual(new ConfigInvalidError('/p.json', reason));
  });
});

describe('checkConfig', () => {
  it('posts the file text to the converter check and throws its reason when the file is rejected', async () => {
    const reason = 'devices/0/parts: is a required property';
    stubBackend({ post: respond({ ok: false, error: reason }, false, 400) });

    await expect(checkConfig('{"devices": []}')).rejects.toThrow(reason);
    expect(fetch).toHaveBeenCalledWith('/converter-ext/config/check', expect.objectContaining({
      method: 'POST',
      body: '{"devices": []}',
    }));
  });

  it('passes when the converter accepts the file', async () => {
    stubBackend({ post: respond({ ok: true }) });

    await expect(checkConfig('{}')).resolves.toBeUndefined();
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

  it('throws ConfigVersionError when the converter rejects an imported file of another version', async () => {
    const rejected = { ok: false, code: 'version', version: '0.1', expected: '0.2' };
    stubBackend({ post: respond(rejected, false, 400) });

    await expect(checkConfig('{}')).rejects.toEqual(new ConfigVersionError('0.1', '0.2'));
  });
});
