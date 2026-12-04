import { runInAction } from 'mobx';
import ConfiguratorStore from './configurator-store';
import ExportsState from './exports-state';

const config = {
  schema_version: '0.7',
  devices: [
    {
      did: 'd10',
      name: 'wb-gpio',
      parts: [{
        pid: 1,
        type: 'switch',
        name: 'Реле',
        properties: [{ role: 'on_off', binding: { state: '/devices/wb-gpio/controls/A1_OUT' } }],
      }],
    },
    { did: 'd30', name: 'X', parts: [{ pid: 1, type: 'thermostat', properties: [] }] },
  ],
};
const json = JSON.stringify(config);

const live = { meta: () => null };

const respond = (body: unknown, ok = true, status = ok ? 200 : 500) => ({
  ok,
  status,
  json: async () => body,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

const status = (extra: object = {}) => respond({ has_config: true, parses: true, path: '/p.json', ...extra });

// The converter gives out did and pid to new ones and answers with the adapters from `saved`.
const converted = (body: string, saved: unknown[]) => {
  const sent = JSON.parse(body).config;
  return respond({
    ok: true,
    config: {
      ...sent,
      devices: sent.devices.map((device, index) => ({
        did: `n${index}`,
        ...device,
        parts: device.parts.map((part, partIndex) => ({ pid: partIndex + 1, ...part })),
      })),
    },
    exports: saved,
  });
};

// Answers by URL; the bodies posted to the config go to posts. /exports answers in turn, the last one repeats.
const stubBackend = (routes: {
  status?: unknown[]; config?: unknown; post?: unknown; adapters?: unknown; exports?: unknown[]; saved?: unknown[];
}) => {
  const exports = [...(routes.exports ?? [respond(null, false, 404)])];
  const posts: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: unknown }) => {
    if (url.endsWith('/adapters')) {
      return routes.adapters ?? respond(null, false);
    }
    if (url.endsWith('/exports')) {
      return exports.length > 1 ? exports.shift() : exports[0];
    }
    if (url.endsWith('/status')) {
      return routes.status[0];
    }
    if (init?.method === 'POST') {
      posts.push(String(init.body));
      return routes.post ?? converted(String(init.body), routes.saved ?? []);
    }
    return routes.config;
  }));
  return posts;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ConfiguratorStore adapter switches', () => {
  const MATTER = 'matter-bridge';
  const relay = (key: string) => ({ type: 'switch', name: key, bind: { on_off: key } });
  const okMatter = (devices: object = {}) => ({ id: MATTER, state: 'ok', default: true, devices });
  const exportsOf = (...adapters: unknown[]) => respond({ adapters });

  // The config is read and then the switches, as on the page; the rest of routes answer the saving.
  const opened = async (routes: Parameters<typeof stubBackend>[0]) => {
    const posts = stubBackend({ status: [status({ modified_at: 1 })], config: respond(config), ...routes });
    const store = new ConfiguratorStore();
    await store.load();
    await vi.waitFor(() => expect(store.exports.reading).not.toBe('loading'));
    return { store, posts, device: store.devices[0] };
  };

  // Reads of /exports, counting the first one on opening.
  const exportsReads = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith('/exports')).length;

  it('waits for the switches apart from the config, then takes the record of the adapter or its default', async () => {
    let answer: (_value: unknown) => void;
    stubBackend({
      status: [status({ modified_at: 1 })],
      config: respond(config),
      exports: [new Promise((resolve) => {
        answer = resolve;
      })],
    });
    const store = new ConfiguratorStore();

    await store.load();
    const [device] = store.devices;
    expect(store.exports.of(MATTER)).toBeNull();
    expect(store.exports.switchOf(device, MATTER)).toBe(false);

    answer(exportsOf(okMatter({ d10: { enabled: false } }), { id: 'alice', state: 'no_api' }));
    await vi.waitFor(() => expect(store.exports.reading).toBe('read'));
    expect(store.exports.switchOf(device, MATTER)).toBe(false);
    expect(store.exports.of('alice')).toEqual({ id: 'alice', state: 'no_api' });

    store.addDevice('Новое', [relay('r/K9')]);
    expect(store.exports.switchOf(store.selected, MATTER)).toBe(true);
  });

  it('marks every adapter unreachable when the converter does not answer /exports, the switch off', async () => {
    const { store, device } = await opened({ exports: [respond('<html>', false, 404)] });

    expect(store.exports.reading).toBe('failed');
    expect(store.exports.of(MATTER)).toEqual({ id: MATTER, state: 'unreachable', isConverterSilent: true });
    store.setAdapters(device, { [MATTER]: true });
    expect(store.exports.switchOf(device, MATTER)).toBe(false);
    expect(store.isDirty).toBe(false);
  });

  it('counts a switch turned and turned back as no change, and revert drops a switch edit', async () => {
    const { store, device } = await opened({ exports: [exportsOf(okMatter())] });

    store.setAdapters(device, { [MATTER]: false });
    expect(store.isDirty).toBe(true);
    store.setAdapters(device, { [MATTER]: true });
    expect(store.isDirty).toBe(false);

    store.setAdapters(device, { [MATTER]: false });
    store.revert();
    expect(store.isDirty).toBe(false);
    expect(store.exports.switchOf(store.devices[0], MATTER)).toBe(true);
  });

  it('drops the switch edit of a removed device and of every device on import', async () => {
    const { store, device } = await opened({ exports: [exportsOf(okMatter())] });

    store.setAdapters(device, { [MATTER]: false });
    store.removeDevice(device.id);
    expect(store.exports.pending).toEqual({});

    store.revert();
    store.setAdapters(store.devices[0], { [MATTER]: false });
    store.importConfig(json);
    expect(store.exports.pending).toEqual({});
    expect(store.exports.switchOf(store.devices[0], MATTER)).toBe(true);
  });

  it('sends only the changed switch of a saved device by did and takes the answer of the adapter', async () => {
    const { store, posts, device } = await opened({
      exports: [exportsOf(okMatter())],
      saved: [okMatter({ d10: { enabled: false } })],
    });
    store.setAdapters(device, { [MATTER]: false });

    const saved = await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({ [MATTER]: { devices: { d10: { enabled: false } }, new: {} } });
    expect(saved.refused).toEqual([]);
    expect(store.isDirty).toBe(false);
    expect(store.exports.switchOf(device, MATTER)).toBe(false);
    expect(exportsReads()).toBe(1);
  });

  it('sends a new device by its index, keeps it unsaved when the adapter times out and rereads', async () => {
    const { store, posts } = await opened({
      exports: [exportsOf(okMatter()), exportsOf(okMatter())],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    const lamp = store.addDevice('Лампа', [relay('r/K9')]);
    store.setAdapters(lamp, { [MATTER]: false });

    const saved = await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({ [MATTER]: { devices: {}, new: { 1: { enabled: false } } } });
    expect(saved.refused).toEqual([{ id: MATTER, state: 'timeout', newOff: ['Лампа'] }]);
    expect(exportsReads()).toBe(2);
    expect(lamp.did).toBe('n1');
    expect(store.exports.switchOf(lamp, MATTER)).toBe(false);
    expect(store.isDirty).toBe(true);

    await store.save(live, async () => true);
    expect(JSON.parse(posts[1]).exports).toEqual({ [MATTER]: { devices: { n1: { enabled: false } }, new: {} } });
  });

  it('reports an adapter that refused with its reason and an adapter missing from the answer', async () => {
    const registry = [{ id: MATTER }, { id: 'alice' }];
    const { store } = await opened({
      adapters: respond(registry),
      exports: [exportsOf(okMatter(), { ...okMatter(), id: 'alice' })],
      saved: [{ id: MATTER, state: 'error', error: 'disk full' }],
    });
    store.setAdapters(store.devices[0], { [MATTER]: false, alice: false });

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual([
      { id: MATTER, state: 'error', error: 'disk full', newOff: [] },
      { id: 'alice', state: 'error', newOff: [] },
    ]);
  });

  it('throws with the reason of the converter when it refuses the switches and keeps them unsaved', async () => {
    const { store } = await opened({
      exports: [exportsOf(okMatter())],
      post: respond({ ok: false, error: 'unknown adapter alice', code: 'exports' }, false, 400),
    });
    store.setAdapters(store.devices[0], { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow(/^unknown adapter alice$/);
    expect(store.isDirty).toBe(true);
  });

  it('never sends a switch to an adapter without the api', async () => {
    const { store, posts, device } = await opened({ exports: [exportsOf({ id: MATTER, state: 'no_api' })] });
    store.setAdapters(device, { [MATTER]: false });
    store.setName(device, 'Насос');

    await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({});
  });

  it('takes the adapters of a 500 answer that failed to write the file, rereads and throws the reason', async () => {
    const { store, device } = await opened({
      exports: [exportsOf(okMatter()), respond(null, false, 404)],
      post: respond(
        { ok: false, error: 'No space left', exports: [okMatter({ d10: { enabled: false } })] }, false, 500,
      ),
    });
    store.setAdapters(device, { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow(/^No space left$/);

    expect(exportsReads()).toBe(2);
    expect(store.exports.reading).toBe('failed');
    expect(store.exports.switchOf(device, MATTER)).toBe(false);
    expect(store.exports.pending).toEqual({});
  });

  it('rereads the switches when saving fails in the network, and the adapter shows what it holds', async () => {
    const { store, device } = await opened({
      exports: [exportsOf(okMatter()), exportsOf(okMatter({ d10: { enabled: false } }))],
    });
    const answer = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (url, init) => (
      init?.method === 'POST' ? Promise.reject(new TypeError('Failed to fetch')) : answer(url, init)));
    store.setAdapters(device, { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow('Failed to fetch');

    expect(exportsReads()).toBe(2);
    expect(store.exports.pending).toEqual({});
    expect(store.isDirty).toBe(false);
  });

  it('drops an adapter that timed out but holds every sent switch on the reread', async () => {
    const { store } = await opened({
      exports: [exportsOf(okMatter()), exportsOf(okMatter({ d10: { enabled: false }, n1: { enabled: false } }))],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    store.setAdapters(store.devices[0], { [MATTER]: false });
    store.setAdapters(store.addDevice('Лампа', [relay('r/K9')]), { [MATTER]: false });

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual([]);
    expect(store.isDirty).toBe(false);
  });

  it('keeps an adapter that timed out with only the new devices it still does not hold switched off', async () => {
    const { store } = await opened({
      exports: [exportsOf(okMatter()), exportsOf(okMatter({ n1: { enabled: false } }))],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    store.setAdapters(store.addDevice('Лампа', [relay('r/K9')]), { [MATTER]: false });
    store.setAdapters(store.addDevice('Фен', [relay('r/K8')]), { [MATTER]: false });

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual([{ id: MATTER, state: 'timeout', newOff: ['Фен'] }]);
  });
});

describe('ExportsState reading against a saving answer', () => {
  const MATTER = 'matter-bridge';
  const device = { id: 'did:d10', did: 'd10', name: 'X', zoneId: '', rows: [] };

  // /exports answers once, when the test says so.
  const deferredExports = () => {
    let answer: (_adapters: unknown[]) => void;
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => {
      answer = (adapters) => resolve(respond({ adapters }));
    })));
    return (adapters: unknown[]) => answer(adapters);
  };

  it('ignores an answer of a read sent before the saving answer was taken', async () => {
    const answer = deferredExports();
    const exports = new ExportsState(() => [device]);
    runInAction(() => {
      exports.states = { [MATTER]: { id: MATTER, state: 'ok', default: true, devices: {} } };
      exports.reading = 'read';
    });

    const late = exports.read();
    exports.take([{ id: MATTER, state: 'ok', default: true, devices: { d10: { enabled: false } } }]);
    answer([{ id: MATTER, state: 'ok', default: true, devices: {} }]);
    await late;

    expect(exports.switchOf(device, MATTER)).toBe(false);
  });

  it('fills a first reading overtaken by a saving answer only with the adapters it does not name', async () => {
    const answer = deferredExports();
    const exports = new ExportsState(() => [device]);

    const first = exports.read(true);
    exports.take([{ id: MATTER, state: 'timeout' }]);
    answer([{ id: MATTER, state: 'ok', default: true, devices: {} }, { id: 'alice', state: 'no_api' }]);
    await first;

    expect(exports.reading).toBe('read');
    expect(exports.of(MATTER)).toEqual({ id: MATTER, state: 'timeout' });
    expect(exports.of('alice')).toEqual({ id: 'alice', state: 'no_api' });
  });
});
