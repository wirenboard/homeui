import {
  config, json, live, respond, status, stubBackend,
} from '@/test/configurator-backend';
import { request } from '@/test/mocks/request';
import ConfiguratorStore, {
  BackendVersionError, ConfigFormatError, ConfigInvalidError, ConfigParseError,
} from './configurator-store';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

describe('ConfiguratorStore.importConfig', () => {
  it('replaces the model with the file as unsaved changes and revert restores everything', () => {
    const store = new ConfiguratorStore();

    expect(store.importConfig(json)).toBe(2);
    expect(store.devices.map((device) => device.name)).toEqual(['wb-gpio']);
    expect(store.raw).toHaveLength(1);
    expect(store.selection).toEqual({ id: 'did:d10' });
    expect(store.isDirty).toBe(true);

    store.revert();
    expect(store.devices).toEqual([]);
    expect(store.raw).toEqual([]);
    expect(store.isDirty).toBe(false);
  });

  it('rejects a file without a devices list and keeps the model', () => {
    const store = new ConfiguratorStore();

    expect(() => store.importConfig('{"schema_version": "0.2"}')).toThrow(ConfigFormatError);
    expect(store.isDirty).toBe(false);
  });

});

afterEach(() => {
  vi.resetAllMocks();
});

describe('ConfiguratorStore.load', () => {
  it('marks the backend unavailable and starts empty when the status request fails', async () => {
    stubBackend({ status: [new Error('offline')] });
    const store = new ConfiguratorStore();

    await store.load();

    expect(store.backendState).toBe('unavailable');
    expect(store.devices).toEqual([]);
    expect(store.isLoading).toBe(false);
  });

  it('starts empty without fetching the config when the controller has none', async () => {
    stubBackend({ status: [respond({ has_config: false })] });
    const store = new ConfiguratorStore();

    await store.load();

    expect(store.backendState).toBe('available');
    expect(request.get.mock.calls.map(([url]) => url)).not.toContain('/device-configurator/config');
  });

  it.each([
    ['ConfigParseError when the saved config does not parse',
      { status: [status({ parses: false })] }, new ConfigParseError('/p.json')],
    ['the HTTP status when the config request fails',
      { status: [status()], config: respond('', false) }, new Error('500')],
    ['ConfigInvalidError with the path and the reason when the backend answers 422',
      { status: [status()], config: respond({ ok: false, error: 'bad', path: '/p.json' }, false, 422) },
      new ConfigInvalidError('/p.json', 'bad')],
  ])('throws %s', async (_title, routes, error) => {
    stubBackend(routes);

    await expect(new ConfiguratorStore().load()).rejects.toEqual(error);
  });

  it('loads the saved config as the clean state', async () => {
    stubBackend({ status: [status({ modified_at: 1 })], config: respond(config) });
    const store = new ConfiguratorStore();

    await store.load();

    expect(store.devices[0].rows[0])
      .toMatchObject({ pid: 1, type: 'switch.relay', bind: { on_off: 'wb-gpio/A1_OUT' } });
    expect(store.raw).toHaveLength(1);
    expect(store.isDirty).toBe(false);
  });
});

describe('ConfiguratorStore.save', () => {
  const loaded = async (modifiedAt: number, routes: Parameters<typeof stubBackend>[0]) => {
    stubBackend({ status: [status({ modified_at: modifiedAt })], config: respond(config) });
    const store = new ConfiguratorStore();
    await store.load();
    return { store, posts: stubBackend(routes) };
  };

  it('posts without asking when the file on the controller has not changed since loading', async () => {
    const { store, posts } = await loaded(1, { status: [status({ modified_at: 1 }), status({ modified_at: 2 })] });
    store.updateRow(store.devices[0].rows[0], { name: 'Насос' });
    const confirm = vi.fn(async () => true);

    const built = await store.save(live, confirm);

    expect(confirm).not.toHaveBeenCalled();
    expect(posts[0].config.devices[0].parts[0].name).toBe('Насос');
    expect(posts[0].connectors).toEqual({});
    expect(built.config.devices).toHaveLength(2);
    expect(built.refused).toEqual([]);
    expect(store.isDirty).toBe(false);
  });

  it('asks before overwriting a file changed on the controller and posts nothing on refusal', async () => {
    const { store, posts } = await loaded(1, { status: [status({ modified_at: 5 })] });

    expect(await store.save(live, async () => false)).toBeNull();
    expect(posts).toEqual([]);
    expect(store.isSaving).toBe(false);
  });

  it('throws with the backend message when the config is rejected', async () => {
    const { store } = await loaded(1, { status: [status({ modified_at: 1 })], post: respond('bad schema', false) });

    await expect(store.save(live, async () => true)).rejects.toThrow('500 bad schema');
  });

  it.each([
    ['the reason of any refusal', { ok: false, error: 'duplicate did d12' }, new Error('duplicate did d12')],
    ['BackendVersionError when the backend works with another config version',
      { ok: false, code: 'version', version: '0.7', expected: '0.8', error: 'x' }, new BackendVersionError('0.8')],
  ])('throws %s from the JSON answer of the backend', async (_title, answer, error) => {
    const { store } = await loaded(1, { status: [status({ modified_at: 1 })], post: respond(answer, false, 400) });

    await expect(store.save(live, async () => true)).rejects.toEqual(error);
  });

  it('throws and posts nothing while device names conflict', async () => {
    const { store, posts } = await loaded(1, { status: [status({ modified_at: 1 })] });
    store.addDevice('Другое', [{ type: 'switch.relay', name: 'K2', bind: { on_off: 'wb-gpio/A2_OUT' } }]);
    store.setName(store.devices[1], 'wb-gpio');

    await expect(store.save(live, async () => true)).rejects.toThrow();
    expect(posts).toEqual([]);
    expect(store.isSaving).toBe(false);
  });

  it('drops devices left without rows after saving', async () => {
    const { store } = await loaded(1, { status: [status({ modified_at: 1 })] });
    store.removeRow(store.devices[0], store.devices[0].rows[0]);

    await store.save(live, async () => true);

    expect(store.devices).toEqual([]);
    expect(store.isDirty).toBe(false);
  });

  it('keeps an edit made while saving unsaved, and revert brings back what was sent', async () => {
    const { store, posts } = await loaded(1, { status: [status({ modified_at: 5 }), status({ modified_at: 6 })] });
    store.updateRow(store.devices[0].rows[0], { name: 'Насос' });

    await store.save(live, async () => {
      store.updateRow(store.devices[0].rows[0], { name: 'Полив' });
      return true;
    });

    expect(posts[0].config.devices[0].parts[0].name).toBe('Насос');
    expect(store.isDirty).toBe(true);
    store.revert();
    expect(store.devices[0].rows[0].name).toBe('Насос');
    expect(store.isDirty).toBe(false);
  });

  it('keeps a draft part unsaved after saving without it, with the ids of the written parts', async () => {
    const { store, posts } = await loaded(1, { status: [status({ modified_at: 1 })] });
    store.addRows(store.devices[0], [{ type: 'switch.relay', name: 'Черновик', bind: {} }]);

    await store.save(live, async () => true);

    expect(posts[0].config.devices[0].parts).toHaveLength(1);
    expect(store.devices[0].rows.map(({ pid }) => pid)).toEqual([1, undefined]);
    expect(store.isDirty).toBe(true);
    store.removeRow(store.devices[0], store.devices[0].rows[1]);
    expect(store.isDirty).toBe(false);
  });
});

describe('ConfiguratorStore editing', () => {
  const relay = (key: string) => ({ type: 'switch.relay', name: key, bind: { on_off: key } });

  it('marks devices over 10 parts of any types and a config over 254 parts and refuses to save them', async () => {
    const posts = stubBackend({ status: [status({ modified_at: 1 })] });
    const store = new ConfiguratorStore();
    const big = store.addDevice('Big', [
      ...Array.from({ length: 6 }, (_, index) => relay(`wb-mr6c_1/K${index}`)),
      ...Array.from({ length: 5 }, (_, index) => ({ ...relay(`wb-mdm3_1/K${index}`), type: 'light' })),
    ]);

    expect([...store.partLimits.overDevices]).toEqual([big.id]);
    await expect(store.save(live, async () => true)).rejects.toThrow('Too many');

    store.removeRow(big, big.rows[0]);
    expect(store.partLimits.overDevices.size).toBe(0);
    Array.from({ length: 244 }, (_, index) => store.addDevice(`D${index}`, [relay(`d/K${index}`)]));
    expect(store.partLimits.count).toBe(254);
    expect(store.partLimits.isOverTotal).toBe(false);
    store.addDevice('Extra', [relay('d/K999')]);
    expect(store.partLimits.isOverTotal).toBe(true);
    await expect(store.save(live, async () => true)).rejects.toThrow('Too many');
    expect(posts).toEqual([]);
  });

  it('counts the parts that get written: raw entries count, rows without a required channel do not', () => {
    const store = new ConfiguratorStore();
    store.importConfig(json);
    expect(store.partLimits.count).toBe(2);

    store.addDevice('Черновик', [{ type: 'switch.relay', name: 'K1', bind: {} }]);
    expect(store.partLimits.count).toBe(2);
  });

  it('adding a device with a taken name gives the new card a numeric suffix and keeps the first card', () => {
    const store = new ConfiguratorStore();
    const first = store.addDevice('WB-MR6C 1', [relay('wb-mr6c_1/K1')]);

    store.addDevice('WB-MR6C 1', [relay('wb-mr6c_1/K2')]);
    const third = store.addDevice('WB-MR6C 1', [relay('wb-mr6c_1/K3')]);

    expect(store.devices.map((device) => device.name)).toEqual(['WB-MR6C 1', 'WB-MR6C 1 2', 'WB-MR6C 1 3']);
    expect(first.rows).toEqual([{ ...relay('wb-mr6c_1/K1'), name: '' }]);
    expect(store.selected).toBe(third);
    expect(store.nameConflicts.size).toBe(0);
  });

  it('marks both cards as conflicting when one is renamed to the name of the other, ignoring spaces only', () => {
    const store = new ConfiguratorStore();
    const first = store.addDevice('Кухня', [relay('r/K1')]);
    const second = store.addDevice('Зал', [relay('r/K2')]);

    store.setName(second, 'кухня');
    expect(store.nameConflicts.size).toBe(0);

    store.setName(second, ' Кухня ');
    expect(Array.from(store.nameConflicts)).toEqual([first.id, second.id]);

    store.setName(first, '');
    store.setName(second, 'own-10');
    expect(Array.from(store.nameConflicts)).toEqual([]);
    expect(Array.from(store.nameless)).toEqual([first.id]);
  });

  it('changes the row type keeping the binding on the primary role and dropping roles the new type lacks', () => {
    const store = new ConfiguratorStore();
    const device = store.addDevice('Щит', [
      { type: 'openable.curtain', name: 'Шторы', bind: { position: 'dimmer/Level', on_off: 'dimmer/K1' } },
      { type: 'sensor.number', name: 'Уровень', unit: 'V', bind: { number: 'msw/level', battery: 'msw/battery' } },
      { type: 'sensor.button', name: 'Кнопка', bind: { press: 'b/a', battery: 'b/bat' } },
    ]);
    store.changeType(device.rows[0], 'light', 'brightness', 'Свет');
    store.changeType(device.rows[1], 'sensor.temperature', 'temperature', 'Температура');
    store.changeType(device.rows[2], 'switch.relay', 'on_off', 'Кнопка');

    expect(device.rows).toEqual([
      { type: 'light', name: 'Свет', bind: { brightness: 'dimmer/Level', on_off: 'dimmer/K1' } },
      { type: 'sensor.temperature', name: 'Температура', bind: { temperature: 'msw/level', battery: 'msw/battery' } },
      { type: 'switch.relay', name: 'Кнопка', bind: { on_off: 'b/a' } },
    ]);
  });

  it('removes a device and moves the selection to the first remaining one', () => {
    const store = new ConfiguratorStore();
    const first = store.addDevice('A', [relay('r/K1')]);
    const second = store.addDevice('B', [relay('r/K2')]);

    store.removeDevice(second.id);

    expect(store.devices).toEqual([first]);
    expect(store.selected).toBe(first);
  });

  it('counts usedKeys only by bindings and tracks binding and unbinding of roles', () => {
    const store = new ConfiguratorStore();
    store.addDevice('Щит', [{ type: 'light', name: 'Свет', bind: {} }]);
    const row = store.devices[0].rows[0];
    expect(store.usedKeys.size).toBe(0);

    store.bindRole(row, 'brightness', 'dimmer/Channel 1');
    store.bindRole(row, 'on_off', 'dimmer/K1');
    store.bindRole(row, 'on_off', null);

    expect(row.bind).toEqual({ brightness: 'dimmer/Channel 1' });
    expect(Array.from(store.usedKeys)).toEqual(['dimmer/Channel 1']);
  });
});

describe('ConfiguratorStore connectors registry', () => {
  it('takes the registry files from /connectors as they are, nothing about connectors from the status', async () => {
    const store = new ConfiguratorStore();
    const matter = { id: 'matter-bridge', manifest_version: 1, package: 'wb-mqtt-matter-bridge', extra: 'kept' };
    stubBackend({
      connectors: respond([matter]),
      status: [respond({ has_config: false, connectors: [{ id: 'matter-bridge', active: false }] })],
    });

    await store.load();

    expect(store.connectors).toEqual([matter]);
  });

});
