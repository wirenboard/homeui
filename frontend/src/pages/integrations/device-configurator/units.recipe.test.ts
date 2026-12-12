// @vitest-environment happy-dom
import { recipeUnits } from './units';

const CLASSES: [RegExp, string][] = [[/^Temperature|^External Sensor/, 'temp'], [/^Humidity/, 'hum'], [/^P /, 'power'],
  [/energy/, 'energy']];

vi.mock('./utils', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  deviceTitle: (id: string) => id.toUpperCase(),
  classifyCell: ({ controlId }: { controlId: string }) =>
    ({ cls: CLASSES.find(([pattern]) => pattern.test(controlId))?.[1] ?? 'none' }),
}));

const summary = (id: string, controlIds: string[]) => recipeUnits(
  id,
  controlIds.map((controlId) => ({ id: `${id}/${controlId}`, controlId, name: controlId, units: 'W' })) as any[],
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

  it('merges the rows of one channel number for an index split and drops the type choice of a merged device', () => {
    expect(summary('wb-map6s_1', ['P 1', 'AP energy 1', 'P 2'])).toEqual([
      ['wb-map6s_1#1', 'Channel 1', [{ power: 'wb-map6s_1/P 1' }, { energy: 'wb-map6s_1/AP energy 1' }], []],
      ['wb-map6s_1#2', 'Channel 2', [{ power: 'wb-map6s_1/P 2' }], ['sensor.power']],
    ]);
  });
});
