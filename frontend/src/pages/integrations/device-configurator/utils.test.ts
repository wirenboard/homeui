// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import i18n from '@/i18n/config';
import { configuratorStore, type Device } from '@/stores/device-configurator';
import type { Cell } from '@/stores/devices';
import {
  defaultName, exportReason, formatValue, hasLostBinding, liveControls, matchesQuery, refusedText,
} from './utils';

const cell = (fields: Partial<Cell>) => fields as Cell;

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('defaultName', () => {
  it('names a channel by the channel name, the role or both, depending on the type and the class', () => {
    expect([
      defaultName('', cell({ name: 'K1' }), 'bin_rw'),
      defaultName('setting.number', cell({ name: 'LED Period' }), 'setting'),
      defaultName('sensor.temperature', cell({ name: 'Temp 1' }), 'temp'),
      defaultName('light', cell({ name: 'K1' }), 'bin_rw'),
    ]).toEqual(['K1', 'LED Period', 'Temperature', 'Light K1']);
  });
});

describe('formatValue', () => {
  it('shows a dash for no value, words for buttons and booleans, translated units and enum names', () => {
    const getEnumName = (value: string) => ({ 2: 'Auto' })[value] ?? value;
    expect([
      formatValue(undefined),
      formatValue(cell({ type: 'value', value: '-' })),
      formatValue(cell({ type: 'pushbutton' })),
      formatValue(cell({ type: 'switch', valueType: 'boolean', value: true })),
      formatValue(cell({ type: 'value', valueType: 'number', value: 21.5, units: 'deg C' })),
      formatValue(cell({ type: 'value', valueType: 'number', value: 2, isEnum: true, getEnumName })),
    ]).toEqual(['—', '—', 'button', 'on', '21.5 °C', 'Auto']);
  });
});

describe('hasLostBinding', () => {
  const card = (key: string): Device => ({
    id: 'd', name: 'd', zoneId: '',
    rows: [{ pid: 1, name: 'K1', type: 'switch', bind: { on_off: key } }],
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is false while the bound control is published and true once it is gone', () => {
    vi.spyOn(liveControls, 'meta').mockImplementation((deviceId, controlId) =>
      (deviceId === 'relay' && controlId === 'K1' ? { type: 'switch' } : null));

    expect(hasLostBinding(card('relay/K1'))).toBe(false);
    expect(hasLostBinding(card('relay/K2'))).toBe(true);
  });
});

describe('exportReason / refusedText', () => {
  it('words why the choice of an adapter is not known, the backend not answering first', () => {
    expect([
      exportReason({ state: 'stopped' }),
      exportReason({ state: 'timeout' }),
      exportReason({ state: 'error', error: 'disk full' }),
      exportReason({ state: 'error', error: 'HTTP 503: device_metadata_unread' }),
      exportReason({ state: 'unsupported' }),
      exportReason({ state: 'unreachable', isBackendSilent: true }),
    ]).toEqual([
      'the service is not running',
      'starting or not answering',
      'the adapter refused: disk full',
      'the device metadata file cannot be read — open the adapter page',
      'this adapter version is not supported',
      'the configurator did not answer',
    ]);
  });

  it('lists the refusing adapters by title and tells about new devices switched on they do not give', () => {
    runInAction(() => {
      configuratorStore.adapters = [{ id: 'matter-bridge', title: { en: 'Matter Bridge' } }];
    });

    expect(refusedText([
      { id: 'matter-bridge', state: 'stopped', newOn: ['Lamp', 'Fan'] },
      { id: 'alice', state: 'error', error: '<b>', newOn: [] },
    ], 'en')).toBe('The "Show in apps" choice was not accepted: Matter Bridge (the service is not running), '
      + 'alice (the adapter refused: <b>). Matter Bridge did not get the choice for new devices: Lamp, Fan. '
      + 'Without it, it does not pass them on - press Save again once Matter Bridge is running.');
  });

  it('tells to switch the new devices on by hand for an adapter that did not answer before the save', () => {
    runInAction(() => {
      configuratorStore.adapters = [{ id: 'matter-bridge', title: { en: 'Matter Bridge' } }];
    });

    expect(refusedText([{ id: 'matter-bridge', state: 'stopped', newOn: ['Lamp'], isUnasked: true }], 'en'))
      .toBe('The "Show in apps" choice was not accepted: Matter Bridge (the service is not running). '
        + 'Matter Bridge did not answer, the new devices were not passed to it: Lamp. '
        + 'Once Matter Bridge is running, switch on "Show in apps" for them.');
  });
});

describe('matchesQuery', () => {
  it('finds a device by a part name, a bound control or its zone, ignoring case and spaces, '
    + 'and misses an unrelated text', () => {
    runInAction(() => {
      configuratorStore.zones = [{ id: 'z', name: 'Коридор' }];
    });
    const device = {
      id: 'd', name: 'Щит', zoneId: 'z',
      rows: [{ pid: 1, name: 'Насос', type: 'switch', bind: { on_off: 'wb-mr6c_1/K1' } }],
    } as Device;

    expect([' насос ', 'MR6C_1/k1', ' коридор ', '', 'лампа'].map((query) => matchesQuery(device, query)))
      .toEqual([true, true, true, true, false]);
  });
});
