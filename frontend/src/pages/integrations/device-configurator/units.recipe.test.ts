// @vitest-environment happy-dom
import { recipeUnits } from './units';

const CLASSES: [RegExp, string][] = [[/^Temperature|^External Sensor/, 'temp'], [/^Humidity/, 'hum'],
  [/^K\d/, 'bin_rw']];

vi.mock('./utils', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  deviceTitle: (id: string) => id.toUpperCase(),
  classifyCell: ({ controlId }: { controlId: string }) =>
    ({ cls: CLASSES.find(([pattern]) => pattern.test(controlId))?.[1] ?? 'none' }),
}));

const summary = (id: string, controlIds: string[]) => recipeUnits(
  id,
  controlIds.map((controlId) => ({ id: `${id}/${controlId}`, controlId, name: controlId })) as any[],
  new Set(),
  undefined,
  (index) => `Channel ${index}`,
).map((unit) => [unit.key, unit.name, unit.rows.map((row) => row.bind), unit.choices]);

describe('recipeUnits', () => {
  it('puts all channels of a model without a split into one device named after the controller device', () => {
    expect(summary('wb-msw-v4_1', ['Temperature', 'Humidity'])).toEqual([
      ['wb-msw-v4_1', 'WB-MSW-V4_1', [{ temperature: 'wb-msw-v4_1/Temperature' }, { humidity: 'wb-msw-v4_1/Humidity' }],
        []],
    ]);
  });

  it('makes a device of every row for a row split, named after its channel and keeping the type choice', () => {
    expect(summary('wb-m1w2_1', ['External Sensor 1', 'External Sensor 2'])).toEqual([
      ['wb-m1w2_1#row0', 'External Sensor 1', [{ temperature: 'wb-m1w2_1/External Sensor 1' }],
        ['sensor.temperature']],
      ['wb-m1w2_1#row1', 'External Sensor 2', [{ temperature: 'wb-m1w2_1/External Sensor 2' }],
        ['sensor.temperature']],
    ]);
  });

  it('makes a device of every channel number for an index split, named after the number and keeping the type choice',
    () => {
      const choices = ['switch.relay', 'socket', 'light'];
      expect(summary('wb-mrps6_1', ['K1', 'K2'])).toEqual([
        ['wb-mrps6_1#1', 'Channel 1', [{ on_off: 'wb-mrps6_1/K1' }], choices],
        ['wb-mrps6_1#2', 'Channel 2', [{ on_off: 'wb-mrps6_1/K2' }], choices],
      ]);
    });
});
