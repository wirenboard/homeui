import ConfiguratorStore from './configurator-store';
import { toConfig } from './model';
import type { LiveControls } from './types';
import { newZoneId, zoneNameError } from './zones';

vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));

const live: LiveControls = { meta: () => ({ type: 'switch' }) };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const KITCHEN = '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93';
const EMPTY = '9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

const fileWithZones = () => JSON.stringify({
  schema_version: '0.7',
  zones: [{ id: KITCHEN, name: 'Кухня' }, { id: EMPTY, name: 'Антресоль' }],
  devices: [{
    did: 'd10', name: 'Свет', zone: KITCHEN,
    parts: [{ pid: 1, type: 'switch', properties: [{ role: 'on_off', binding: { state: '/devices/r/controls/K1' } }] }],
  }],
});

const loaded = async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () => (url.endsWith('/status') ? { has_config: true, path: '/p.json' } : JSON.parse(fileWithZones())),
  })));
  const store = new ConfiguratorStore();
  await store.load();
  vi.unstubAllGlobals();
  return store;
};

const build = (store: ConfiguratorStore) => toConfig(
  { devices: store.devices, zones: store.zones, raw: store.raw }, live, store.orig,
).config;

describe('configurator zones', () => {
  it('reads zones with their ids and writes them back sorted by name, keeping an empty one', () => {
    const store = new ConfiguratorStore();
    store.importConfig(fileWithZones());

    expect(store.zoneName(store.devices[0].zoneId)).toBe('Кухня');
    const config = build(store);
    expect(config.zones).toEqual([{ id: EMPTY, name: 'Антресоль' }, { id: KITCHEN, name: 'Кухня' }]);
    expect(config.devices[0].zone).toBe(KITCHEN);
  });

  it('gives a new zone a UUID v4 without crypto.randomUUID and finds an existing one by its name', () => {
    vi.stubGlobal('crypto', { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    const store = new ConfiguratorStore();

    const id = store.addZone(' Кладовая ');

    expect(id).toMatch(UUID_V4);
    expect(newZoneId()).not.toBe(id);
    expect(store.zones).toEqual([{ id, name: 'Кладовая' }]);
    expect(store.addZone('кладовая')).toBe(id);
    expect(store.zones).toHaveLength(1);
    expect(store.addZone('  ')).toBe('');
    expect(store.zones).toHaveLength(1);
    vi.unstubAllGlobals();
  });

  it('renames a zone for all its devices keeping the id, and refuses an empty or a taken name', async () => {
    const store = await loaded();
    expect(store.isDirty).toBe(false);

    store.renameZone(KITCHEN, 'Кухня-столовая');
    expect(store.zoneName(store.devices[0].zoneId)).toBe('Кухня-столовая');
    expect(build(store).devices[0].zone).toBe(KITCHEN);
    expect(store.isDirty).toBe(true);

    expect(zoneNameError(store.zones, KITCHEN, '  ')).toBe('empty');
    expect(zoneNameError(store.zones, KITCHEN, ' антресоль')).toBe('taken');
    store.renameZone(KITCHEN, 'Антресоль');
    expect(store.zoneName(KITCHEN)).toBe('Кухня-столовая');
  });

  it('removes only a zone without devices, and revert brings removed and renamed zones back', async () => {
    const store = await loaded();
    const saved = JSON.parse(JSON.stringify(store.zones));
    store.renameZone(KITCHEN, 'Кухня-столовая');

    store.removeZone(KITCHEN);
    store.removeZone(EMPTY);
    expect(store.zones.map((zone) => zone.id)).toEqual([KITCHEN]);
    expect(store.isZoneUsed(KITCHEN)).toBe(true);

    store.setZone(store.devices[0], '');
    store.removeZone(KITCHEN);
    expect(store.zones).toEqual([]);

    expect(store.isDirty).toBe(true);
    store.revert();
    expect(store.zones).toEqual(saved);
    expect(store.isDirty).toBe(false);
  });

  it('keeps a zone that only an entry the page could not parse refers to', () => {
    const store = new ConfiguratorStore();
    store.importConfig(JSON.stringify({
      schema_version: '0.7',
      zones: [{ id: KITCHEN, name: 'Кухня' }],
      devices: [{ did: 'd30', name: 'm', zone: KITCHEN, parts: [{ pid: 1, type: 'thermostat', properties: [] }] }],
    }));

    expect(store.devices).toEqual([]);
    expect(store.isZoneUsed(KITCHEN)).toBe(true);
    store.removeZone(KITCHEN);
    expect(store.zones).toHaveLength(1);
  });

  it('saves new, renamed and empty zones with their ids and leaves nothing unsaved', async () => {
    const store = await loaded();
    const posts: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
      if (init?.method === 'POST') {
        posts.push(init.body);
        return { ok: true, status: 200, json: async () => ({ ok: true, config: JSON.parse(init.body).config }) };
      }
      return { ok: true, status: 200, json: async () => ({ has_config: true, path: '/p.json' }) };
    }));
    const added = store.addZone('Балкон');
    store.renameZone(KITCHEN, 'Кухня-столовая');

    await store.save(live, async () => true);
    vi.unstubAllGlobals();

    expect(JSON.parse(posts[0]).config.zones).toEqual([
      { id: EMPTY, name: 'Антресоль' }, { id: added, name: 'Балкон' }, { id: KITCHEN, name: 'Кухня-столовая' },
    ]);
    expect(store.zones.map((zone) => zone.id)).toContain(EMPTY);
    expect(store.isDirty).toBe(false);
  });
});
