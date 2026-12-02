// @vitest-environment happy-dom
import i18n from '@/i18n/config';
import type { Device } from '@/stores/configurator';
import type { Cell } from '@/stores/devices';
import { defaultName, formatValue, hasLostBinding, liveControls, matchesQuery } from './utils';

const cell = (fields: Partial<Cell>) => fields as Cell;

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('defaultName', () => {
  it('uses the channel name without a type and for numeric classes', () => {
    expect(defaultName('', cell({ name: 'K1' }), 'bin_rw')).toBe('K1');
    expect(defaultName('number_setting', cell({ name: 'LED Period' }), 'setting')).toBe('LED Period');
  });

  it('uses the role for a class with a single type', () => {
    expect(defaultName('temperature_sensor', cell({ name: 'Temp 1' }), 'temp')).toBe('Temperature');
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
});

describe('hasLostBinding', () => {
  const card = (key: string): Device => ({
    id: 'd', name: 'd', zoneId: '', adapterSettings: { matter: true },
    rows: [{ did: 10, name: 'K1', type: 'switch', bind: { on_off: key } }],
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

describe('matchesQuery', () => {
  it('finds a device by a part name or a bound control, ignoring case and spaces, and misses an unrelated text', () => {
    const device = {
      id: 'd', name: 'Щит', zoneId: '', adapterSettings: {},
      rows: [{ did: 10, name: 'Насос', type: 'switch', bind: { on_off: 'wb-mr6c_1/K1' } }],
    } as Device;

    expect([' насос ', 'MR6C_1/k1', '', 'лампа'].map((query) => matchesQuery(device, query)))
      .toEqual([true, true, true, false]);
  });
});
