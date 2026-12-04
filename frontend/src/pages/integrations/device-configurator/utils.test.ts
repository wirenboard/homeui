// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import i18n from '@/i18n/config';
import type { Cell } from '@/stores/devices';
import { configuratorStore, type Device } from '@/stores/integrations/device-configurator';
import {
  defaultName, exportReason, formatValue, hasLostBinding, liveControls, matchesQuery, refusedText,
} from './utils';

const cell = (fields: Partial<Cell>) => fields as Cell;

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('defaultName', () => {
  it('uses the channel name without a type and for numeric classes', () => {
    expect(defaultName('', cell({ name: 'K1' }), 'bin_rw')).toBe('K1');
    expect(defaultName('setting.number', cell({ name: 'LED Period' }), 'setting')).toBe('LED Period');
  });

  it('uses the role for a class with a single type', () => {
    expect(defaultName('sensor.temperature', cell({ name: 'Temp 1' }), 'temp')).toBe('Temperature');
  });

  it('prefixes the channel name with the type for an ambiguous class', () => {
    expect(defaultName('light', cell({ name: 'K1' }), 'bin_rw')).toBe('Light K1');
  });
});

describe('formatValue', () => {
  it('shows a dash for a missing cell or an empty value', () => {
    expect(formatValue(undefined)).toBe('—');
    expect(formatValue(cell({ type: 'value', value: '-' }))).toBe('—');
  });

  it('shows pushbuttons and booleans as words', () => {
    expect(formatValue(cell({ type: 'pushbutton' }))).toBe('button');
    expect(formatValue(cell({ type: 'switch', valueType: 'boolean', value: true }))).toBe('on');
  });

  it('appends translated units', () => {
    expect(formatValue(cell({ type: 'value', valueType: 'number', value: 21.5, units: 'deg C' }))).toBe('21.5 °C');
  });

  it('shows the translated name of an enum value instead of its key', () => {
    const getEnumName = (value: string) => ({ 2: 'Auto' })[value] ?? value;
    expect(formatValue(cell({ type: 'value', valueType: 'number', value: 2, isEnum: true, getEnumName }))).toBe('Auto');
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
  it('words why the choice of an adapter is not known, the converter not answering first', () => {
    expect([
      exportReason({ state: 'stopped' }),
      exportReason({ state: 'timeout' }),
      exportReason({ state: 'error', error: 'disk full' }),
      exportReason({ state: 'unsupported' }),
      exportReason({ state: 'unreachable', isConverterSilent: true }),
    ]).toEqual([
      'the service is not running',
      'starting or not answering',
      'the adapter refused: disk full',
      'this adapter version is not supported',
      'the configurator did not answer',
    ]);
  });

  it('lists the refusing adapters by title and tells about new devices they will pass on', () => {
    runInAction(() => {
      configuratorStore.adapters = [{ id: 'matter-bridge', title: { en: 'Matter Bridge' } }];
    });

    expect(refusedText([
      { id: 'matter-bridge', state: 'stopped', newOff: ['Lamp', 'Fan'] },
      { id: 'alice', state: 'error', error: '<b>', newOff: [] },
    ], 'en')).toBe('The "Show in apps" choice was not accepted: Matter Bridge (the service is not running), '
      + 'alice (the adapter refused: <b>). Matter Bridge did not accept the choice for new devices: Lamp, Fan. '
      + 'If it is running or starts, they will be passed on — switch them off on the Matter Bridge page.');
  });
});

describe('matchesQuery', () => {
  it('finds a device by a part name or a bound control, ignoring case and spaces, and misses an unrelated text', () => {
    const device = {
      id: 'd', name: 'Щит', zoneId: '',
      rows: [{ pid: 1, name: 'Насос', type: 'switch', bind: { on_off: 'wb-mr6c_1/K1' } }],
    } as Device;

    expect([' насос ', 'MR6C_1/k1', '', 'лампа'].map((query) => matchesQuery(device, query)))
      .toEqual([true, true, true, false]);
  });
});
