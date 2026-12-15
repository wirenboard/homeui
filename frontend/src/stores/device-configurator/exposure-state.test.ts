import { AxiosError } from 'axios';
import { runInAction } from 'mobx';
import {
  config, json, live, respond, status, stubBackend,
} from '@/test/configurator-backend';
import { request } from '@/test/mocks/request';
import ConfiguratorStore from './configurator-store';
import ExposureState from './exposure-state';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

afterEach(() => {
  vi.resetAllMocks();
});

describe('ConfiguratorStore adapter switches', () => {
  const MATTER = 'matter-bridge';
  const relay = (key: string) => ({ type: 'switch.relay', name: key, bind: { on_off: key } });
  const okMatter = (devices: object = { d10: { enabled: true } }, isNewOn = true) => ({
    id: MATTER, state: 'ok', expose_new_devices: isNewOn, devices,
  });
  const exposureOf = (...adapters: unknown[]) => respond({ adapters });

  // Reads the config, then the switches, as the page does; other routes answer the save.
  const opened = async (routes: Parameters<typeof stubBackend>[0]) => {
    const posts = stubBackend({ status: [status({ modified_at: 1 })], config: respond(config), ...routes });
    const store = new ConfiguratorStore();
    await store.load();
    await vi.waitFor(() => expect(store.exposure.reading).not.toBe('loading'));
    return { store, posts, device: store.devices[0] };
  };

  // Number of /exposure reads, including the initial one.
  const exposureReads = () => request.get.mock.calls.filter(([url]) => String(url).endsWith('/exposure')).length;

  it('waits for the switches, then takes the record of the adapter, and its setting for a created device', async () => {
    let answer: (_value: unknown) => void;
    stubBackend({
      status: [status({ modified_at: 1 })],
      config: respond(config),
      exposure: [new Promise((resolve) => {
        answer = resolve;
      })],
    });
    const store = new ConfiguratorStore();

    await store.load();
    const [device] = store.devices;
    expect(store.exposure.of(MATTER)).toBeNull();
    expect(store.exposure.switchOf(device, MATTER)).toBe(false);

    answer(exposureOf(okMatter({ d10: { enabled: false } }), { id: 'alice', state: 'no_api' }));
    await vi.waitFor(() => expect(store.exposure.reading).toBe('read'));
    expect(store.exposure.switchOf(device, MATTER)).toBe(false);
    expect(store.exposure.of('alice')).toEqual({ id: 'alice', state: 'no_api' });

    store.addDevice('Новое', [relay('r/K9')]);
    expect(store.exposure.switchOf(store.selected, MATTER)).toBe(true);
  });

  it.each([
    { what: 'a saved device with no record', devices: {}, isNewOn: true },
    { what: 'a device of an imported file without did', devices: { d10: { enabled: true } }, isNewOn: true },
  ])('shows $what switched off: an adapter exposes nothing it has no record of', async ({ devices, isNewOn }) => {
    const { store } = await opened({ exposure: [exposureOf(okMatter(devices, isNewOn))] });
    if (Object.keys(devices).length) {
      const { did: _did, ...noDid } = JSON.parse(json).devices[0];
      store.importConfig(JSON.stringify({ ...config, devices: [noDid] }));
    }

    expect(store.exposure.switchOf(store.devices[0], MATTER)).toBe(false);
  });

  it.each([true, false])('sends a created device untouched as the setting of the adapter says: %s', async (isNewOn) => {
    const { store, posts } = await opened({
      exposure: [exposureOf(okMatter(undefined, isNewOn))],
      saved: [okMatter({ d10: { enabled: true }, n1: { enabled: isNewOn } }, isNewOn)],
    });
    store.addDevice('Лампа', [relay('r/K9')]);

    await store.save(live, async () => true);

    expect(posts[0].exposure_settings).toEqual({ [MATTER]: { devices: {}, new_devices: { 1: { enabled: isNewOn } } } });
    expect(store.isDirty).toBe(false);
  });

  it('tells of a created device an adapter that did not answer will not expose', async () => {
    const { store, posts } = await opened({
      adapters: respond([{ id: MATTER }]),
      exposure: [exposureOf({ id: MATTER, state: 'stopped' })],
    });
    store.addDevice('Лампа', [relay('r/K9')]);

    const saved = await store.save(live, async () => true);

    expect(posts[0].exposure_settings).toEqual({});
    expect(saved.refused).toEqual([{ id: MATTER, state: 'stopped', newOn: ['Лампа'], isUnasked: true }]);
  });

  it('waits for the switches before saving a created device', async () => {
    let answer: (_value: unknown) => void;
    const posts = stubBackend({
      status: [status({ modified_at: 1 })],
      config: respond(config),
      exposure: [new Promise((resolve) => {
        answer = resolve;
      }), exposureOf(okMatter())],
    });
    const store = new ConfiguratorStore();
    await store.load();
    store.addDevice('Лампа', [relay('r/K9')]);

    const saving = store.save(live, async () => true);
    answer(exposureOf(okMatter()));
    await saving;

    expect(posts[0].exposure_settings).toEqual({ [MATTER]: { devices: {}, new_devices: { 1: { enabled: true } } } });
  });

  it('takes an adapter that answers ok without the setting for new devices as unsupported', async () => {
    const { store } = await opened({ exposure: [exposureOf({ id: MATTER, state: 'ok', default: true, devices: {} })] });

    expect(store.exposure.of(MATTER)).toEqual({ id: MATTER, state: 'unsupported' });
  });

  it('marks every adapter unreachable when the backend does not answer /exposure, the switch off', async () => {
    const { store, device } = await opened({ exposure: [respond('<html>', false, 404)] });

    expect(store.exposure.reading).toBe('failed');
    expect(store.exposure.of(MATTER)).toEqual({ id: MATTER, state: 'unreachable', isBackendSilent: true });
    store.switchExposure(device, { [MATTER]: true });
    expect(store.exposure.switchOf(device, MATTER)).toBe(false);
    expect(store.isDirty).toBe(false);
  });

  it('counts a switch turned and turned back as no change, and revert drops a switch edit', async () => {
    const { store, device } = await opened({ exposure: [exposureOf(okMatter())] });

    store.switchExposure(device, { [MATTER]: false });
    expect(store.isDirty).toBe(true);
    store.switchExposure(device, { [MATTER]: true });
    expect(store.isDirty).toBe(false);

    store.switchExposure(device, { [MATTER]: false });
    store.revert();
    expect(store.isDirty).toBe(false);
    expect(store.exposure.switchOf(store.devices[0], MATTER)).toBe(true);
  });

  it('drops the switch edit of a removed device and of every device on import', async () => {
    const { store, device } = await opened({ exposure: [exposureOf(okMatter())] });

    store.switchExposure(device, { [MATTER]: false });
    store.removeDevice(device.id);
    expect(store.exposure.pending).toEqual({});

    store.revert();
    store.switchExposure(store.devices[0], { [MATTER]: false });
    store.importConfig(json);
    expect(store.exposure.pending).toEqual({});
    expect(store.exposure.switchOf(store.devices[0], MATTER)).toBe(true);
  });

  it('sends only the changed switch of a saved device by did and takes the answer of the adapter', async () => {
    const { store, posts, device } = await opened({
      exposure: [exposureOf(okMatter())],
      saved: [okMatter({ d10: { enabled: false } })],
    });
    store.switchExposure(device, { [MATTER]: false });

    const saved = await store.save(live, async () => true);

    expect(posts[0].exposure_settings).toEqual({ [MATTER]: { devices: { d10: { enabled: false } }, new_devices: {} } });
    expect(saved.refused).toEqual([]);
    expect(store.isDirty).toBe(false);
    expect(store.exposure.switchOf(device, MATTER)).toBe(false);
    expect(exposureReads()).toBe(1);
  });

  it('sends a new device by its index, keeps it unsaved when the adapter times out and rereads', async () => {
    const { store, posts } = await opened({
      exposure: [exposureOf(okMatter()), exposureOf(okMatter())],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    const lamp = store.addDevice('Лампа', [relay('r/K9')]);

    const saved = await store.save(live, async () => true);

    expect(posts[0].exposure_settings).toEqual({ [MATTER]: { devices: {}, new_devices: { 1: { enabled: true } } } });
    expect(saved.refused).toEqual([{ id: MATTER, state: 'timeout', newOn: ['Лампа'] }]);
    expect(exposureReads()).toBe(2);
    expect(lamp.did).toBe('n1');
    expect(store.exposure.switchOf(lamp, MATTER)).toBe(true);
    expect(store.isDirty).toBe(true);

    await store.save(live, async () => true);
    expect(posts[1].exposure_settings).toEqual({ [MATTER]: { devices: { n1: { enabled: true } }, new_devices: {} } });
  });

  it('reports an adapter that refused with its reason and an adapter missing from the answer', async () => {
    const registry = [{ id: MATTER }, { id: 'alice' }];
    const { store } = await opened({
      adapters: respond(registry),
      exposure: [exposureOf(okMatter(), { ...okMatter(), id: 'alice' })],
      saved: [{ id: MATTER, state: 'error', error: 'disk full' }],
    });
    store.switchExposure(store.devices[0], { [MATTER]: false, alice: false });

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual([
      { id: MATTER, state: 'error', error: 'disk full', newOn: [] },
      { id: 'alice', state: 'error', newOn: [] },
    ]);
  });

  it('throws with the reason of the backend when it refuses the switches and keeps them unsaved', async () => {
    const { store } = await opened({
      exposure: [exposureOf(okMatter())],
      post: respond({ ok: false, error: 'unknown adapter alice', code: 'exposure_settings' }, false, 400),
    });
    store.switchExposure(store.devices[0], { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow(/^unknown adapter alice$/);
    expect(store.isDirty).toBe(true);
  });

  it('never sends a switch to an adapter without the api', async () => {
    const { store, posts, device } = await opened({ exposure: [exposureOf({ id: MATTER, state: 'no_api' })] });
    store.switchExposure(device, { [MATTER]: false });
    store.setName(device, 'Насос');

    await store.save(live, async () => true);

    expect(posts[0].exposure_settings).toEqual({});
  });

  it('keeps the switch unsaved and throws the reason when the backend could not write the file', async () => {
    const { store, device } = await opened({
      exposure: [exposureOf(okMatter()), exposureOf(okMatter())],
      post: respond({ ok: false, error: 'No space left' }, false, 500),
    });
    store.switchExposure(device, { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow(/^No space left$/);

    expect(exposureReads()).toBe(2);
    expect(store.exposure.switchOf(device, MATTER)).toBe(false);
    expect(store.exposure.pending).toEqual({ [MATTER]: { [device.id]: false } });
  });

  it('rereads the switches when saving fails in the network, and the adapter shows what it holds', async () => {
    const { store, device } = await opened({
      exposure: [exposureOf(okMatter()), exposureOf(okMatter({ d10: { enabled: false } }))],
    });
    request.post.mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK));
    store.switchExposure(device, { [MATTER]: false });

    await expect(store.save(live, async () => true)).rejects.toThrow('Network Error');

    expect(exposureReads()).toBe(2);
    expect(store.exposure.pending).toEqual({});
    expect(store.isDirty).toBe(false);
  });

  it.each([
    ['drops the adapter when it holds every sent switch', { n2: { enabled: true } }, [], false],
    ['keeps the adapter with only the new devices switched on it does not hold', {},
      [{ id: MATTER, state: 'timeout', newOn: ['Фен'] }], true],
  ])('after a timeout of an adapter and a reread %s', async (_title, held, refused, isDirty) => {
    const { store } = await opened({
      exposure: [
        exposureOf(okMatter()), exposureOf(okMatter({ d10: { enabled: false }, n1: { enabled: true }, ...held })),
      ],
      saved: [{ id: MATTER, state: 'timeout' }],
    });
    store.switchExposure(store.devices[0], { [MATTER]: false });
    store.addDevice('Лампа', [relay('r/K9')]);
    store.addDevice('Фен', [relay('r/K8')]);

    const saved = await store.save(live, async () => true);

    expect(saved.refused).toEqual(refused);
    expect(store.isDirty).toBe(isDirty);
  });
});

describe('ExposureState reading against a saving answer', () => {
  const MATTER = 'matter-bridge';
  const device = { id: 'did:d10', did: 'd10', name: 'X', zoneId: '', rows: [] };

  // /exposure answers once, when the test resolves it.
  const deferredExposure = () => {
    let answer: (_adapters: unknown[]) => void;
    stubBackend({
      exposure: [new Promise((resolve) => {
        answer = (adapters) => resolve(respond({ adapters }));
      })],
    });
    return (adapters: unknown[]) => answer(adapters);
  };

  it('ignores an answer of a read sent before the saving answer was taken', async () => {
    const answer = deferredExposure();
    const exposure = new ExposureState(() => [device]);
    runInAction(() => {
      exposure.states = { [MATTER]: { id: MATTER, state: 'ok', expose_new_devices: true, devices: {} } };
      exposure.reading = 'read';
    });

    const late = exposure.read();
    exposure.take([{ id: MATTER, state: 'ok', expose_new_devices: true, devices: { d10: { enabled: false } } }]);
    answer([{ id: MATTER, state: 'ok', expose_new_devices: true, devices: { d10: { enabled: true } } }]);
    await late;

    expect(exposure.switchOf(device, MATTER)).toBe(false);
  });

  it('fills a first reading overtaken by a saving answer only with the adapters it does not name', async () => {
    const answer = deferredExposure();
    const exposure = new ExposureState(() => [device]);

    const first = exposure.read(true);
    exposure.take([{ id: MATTER, state: 'timeout' }]);
    answer([{ id: MATTER, state: 'ok', expose_new_devices: true, devices: {} }, { id: 'alice', state: 'no_api' }]);
    await first;

    expect(exposure.reading).toBe('read');
    expect(exposure.of(MATTER)).toEqual({ id: MATTER, state: 'timeout' });
    expect(exposure.of('alice')).toEqual({ id: 'alice', state: 'no_api' });
  });
});
