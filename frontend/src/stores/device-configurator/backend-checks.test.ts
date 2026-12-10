import { respond, status, stubBackend } from '@/test/configurator-backend';
import { request } from '@/test/mocks/request';
import { checkConfig } from './api';
import ConfiguratorStore, { ConfigVersionError, BackendVersionError } from './configurator-store';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

afterEach(() => {
  vi.resetAllMocks();
});

describe('checkConfig', () => {
  it.each([
    ['its reason', { ok: false, error: 'devices/0/parts: is a required property' },
      new Error('devices/0/parts: is a required property')],
    ['ConfigVersionError for a file of another version',
      { ok: false, code: 'version', version: '0.1', expected: '0.2' }, new ConfigVersionError('0.1', '0.2')],
  ])('posts the file text to the backend check and throws %s when the file is rejected', async (
    _title, answer, error,
  ) => {
    stubBackend({ post: respond(answer, false, 400) });

    await expect(checkConfig('{"devices": []}')).rejects.toEqual(error);
    expect(request.post)
      .toHaveBeenCalledWith('/device-configurator/config/check', '{"devices": []}', expect.anything());
  });

  it('sends the text of a broken file as is, for the backend to tell what is wrong in it', async () => {
    stubBackend({ post: respond({ ok: true }) });
    const text = ' {"devices": [} \n';

    await checkConfig(text);

    const [, body, { transformRequest }] = request.post.mock.calls[0];
    expect(transformRequest.reduce((data: unknown, transform: (data: unknown) => unknown) => transform(data), body))
      .toBe(text);
  });
});

describe('ConfiguratorStore and the config version', () => {
  it('marks a backend of another version as incompatible and does not fetch the config', async () => {
    stubBackend({ status: [status({ schema_version: '9.9' })] });
    const store = new ConfiguratorStore();

    await expect(store.load()).rejects.toEqual(new BackendVersionError('9.9'));
    expect(store.backendState).toBe('incompatible');
    expect(request.get.mock.calls.map(([url]) => url)).not.toContain('/device-configurator/config');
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

  it('refuses to save over a stored file it could not read', async () => {
    const config = { ok: false, code: 'version', version: '0.1', expected: '0.2', error: 'x', path: '/p.json' };
    stubBackend({ status: [status()], config: respond(config, false, 422) });
    const store = new ConfiguratorStore();
    await store.load().catch(() => {});

    await expect(store.save({ meta: () => null }, async () => true)).rejects.toThrow('not read');
    expect(request.post).not.toHaveBeenCalled();
  });

});
