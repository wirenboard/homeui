import { runInAction } from 'mobx';
import ConfiguratorStore from './configurator-store';
import ExportsState from './exports-state';
import {
  config, json, live, respond, status, stubBackend,
} from './test-backend';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ConfiguratorStore adapter switches', () => {
  const MATTER = 'matter-bridge';
  const relay = (key: string) => ({ type: 'switch', name: key, bind: { on_off: key } });
  const okMatter = (devices: object = { d10: { enabled: true } }, isNewOn = true) => ({
    id: MATTER, state: 'ok', export_new_devices: isNewOn, devices,
  });
  const exportsOf = (...adapters: unknown[]) => respond({ adapters });

  // Reads the config, then the switches, as the page does; other routes answer the save.
  const opened = async (routes: Parameters<typeof stubBackend>[0]) => {
    const posts = stubBackend({ status: [status({ modified_at: 1 })], config: respond(config), ...routes });
    const store = new ConfiguratorStore();
    await store.load();
    await vi.waitFor(() => expect(store.exports.reading).not.toBe('loading'));
    return { store, posts, device: store.devices[0] };
  };

  // Number of /exports reads, including the initial one.
  const exportsReads = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith('/exports')).length;

  it('waits for the switches, then takes the record of the adapter, and its setting for a created device', async () => {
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

  it.each([
    { what: 'a saved device with no record', devices: {}, isNewOn: true },
    { what: 'a device of an imported file without did', devices: { d10: { enabled: true } }, isNewOn: true },
  ])('shows $what switched off: an adapter gives nothing it has no record of', async ({ devices, isNewOn }) => {
    const { store } = await opened({ exports: [exportsOf(okMatter(devices, isNewOn))] });
    if (Object.keys(devices).length) {
      const { did: _did, ...noDid } = JSON.parse(json).devices[0];
      store.importConfig(JSON.stringify({ ...config, devices: [noDid] }));
    }

    expect(store.exports.switchOf(store.devices[0], MATTER)).toBe(false);
  });

  it.each([true, false])('sends a created device untouched as the setting of the adapter says: %s', async (isNewOn) => {
    const { store, posts } = await opened({
      exports: [exportsOf(okMatter(undefined, isNewOn))],
      saved: [okMatter({ d10: { enabled: true }, n1: { enabled: isNewOn } }, isNewOn)],
    });
    store.addDevice('Лампа', [relay('r/K9')]);

    await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({ [MATTER]: { devices: {}, new: { 1: { enabled: isNewOn } } } });
    expect(store.isDirty).toBe(false);
  });

  it('tells of a created device an adapter that did not answer will not give', async () => {
    const { store, posts } = await opened({
      adapters: respond([{ id: MATTER }]),
      exports: [exportsOf({ id: MATTER, state: 'stopped' })],
    });
    store.addDevice('Лампа', [relay('r/K9')]);

    const saved = await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({});
    expect(saved.refused).toEqual([{ id: MATTER, state: 'stopped', newOn: ['Лампа'] }]);
  });

  it('waits for the switches before saving a created device', async () => {
    let answer: (_value: unknown) => void;
    const posts = stubBackend({
      status: [status({ modified_at: 1 })],
      config: respond(config),
      exports: [new Promise((resolve) => {
        answer = resolve;
      }), exportsOf(okMatter())],
    });
    const store = new ConfiguratorStore();
    await store.load();
    store.addDevice('Лампа', [relay('r/K9')]);

    const saving = store.save(live, async () => true);
    answer(exportsOf(okMatter()));
    await saving;

    expect(JSON.parse(posts[0]).exports).toEqual({ [MATTER]: { devices: {}, new: { 1: { enabled: true } } } });
  });

  it('takes an adapter that answers ok without the setting for new devices as unsupported', async () => {
    const { store } = await opened({ exports: [exportsOf({ id: MATTER, state: 'ok', default: true, devices: {} })] });

    expect(store.exports.of(MATTER)).toEqual({ id: MATTER, state: 'unsupported' });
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

    const saved = await store.save(live, async () => true);

    expect(JSON.parse(posts[0]).exports).toEqual({ [MATTER]: { devices: {}, new: { 1: { enabled: true } } } });
    expect(saved.refused).toEqual([{ id: MATTER, state: 'timeout', newOn: ['Лампа'] }]);
    expect(exportsReads()).toBe(2);
    expect(lamp.did).toBe('n1');
    expect(store.exports.switchOf(lamp, MATTER)).toBe(true);
    expect(store.isDirty).toBe(true);

    await store.save(live, async () => true);
    expect(JSON.parse(posts[1]).exports).toEqual({ [MATTER]: { devices: { n1: { enabled: true } }, new: {} } });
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
      { id: MATTER, state: 'error', error: 'disk full', newOn: [] },
      { id: 'alice', state: 'error', newOn: [] },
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

  it('keeps an adapter that timed out with only the new devices switched on it still does not hold', async () => {
    const { store } = await opened({
      exports: [exportsOf(okMatter()), exportsOf(okMatter({ d10: { enabled: true }, n1: { enabled: true } }))],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    store.addDevice('Лампа', [relay('r/K9')]);
    store.addDevice('Фен', [relay('r/K8')]);

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual([{ id: MATTER, state: 'timeout', newOn: ['Фен'] }]);
  });
});

describe('ExportsState reading against a saving answer', () => {
  const MATTER = 'matter-bridge';
  const device = { id: 'did:d10', did: 'd10', name: 'X', zoneId: '', rows: [] };

  // /exports answers once, when the test resolves it.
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
      exports.states = { [MATTER]: { id: MATTER, state: 'ok', export_new_devices: true, devices: {} } };
      exports.reading = 'read';
    });

    const late = exports.read();
    exports.take([{ id: MATTER, state: 'ok', export_new_devices: true, devices: { d10: { enabled: false } } }]);
    answer([{ id: MATTER, state: 'ok', export_new_devices: true, devices: { d10: { enabled: true } } }]);
    await late;

    expect(exports.switchOf(device, MATTER)).toBe(false);
  });

  it('fills a first reading overtaken by a saving answer only with the adapters it does not name', async () => {
    const answer = deferredExports();
    const exports = new ExportsState(() => [device]);

    const first = exports.read(true);
    exports.take([{ id: MATTER, state: 'timeout' }]);
    answer([{ id: MATTER, state: 'ok', export_new_devices: true, devices: {} }, { id: 'alice', state: 'no_api' }]);
    await first;

    expect(exports.reading).toBe('read');
    expect(exports.of(MATTER)).toEqual({ id: MATTER, state: 'timeout' });
    expect(exports.of('alice')).toEqual({ id: 'alice', state: 'no_api' });
  });
});
