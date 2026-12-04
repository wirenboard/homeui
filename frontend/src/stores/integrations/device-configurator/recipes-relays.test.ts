import { recipeRows } from './recipes';

describe('WB-MRWM2 recipe', () => {
  const controls = ['K1', 'K2', 'P L1', 'P L2', 'AP energy L1', 'AP energy L2', 'Urms L1', 'Input 1'];

  it('makes a relay, a power sensor and an energy meter for each of the two outputs', () => {
    const rows = recipeRows('wb-mrwm2_21', controls, new Set());

    expect(rows.map(({ row, index, byControl }) => [row.type, Object.values(row.bind)[0], index, byControl])).toEqual([
      ['switch', 'wb-mrwm2_21/K1', 1, true],
      ['sensor.power', 'wb-mrwm2_21/P L1', 1, true],
      ['sensor.energy', 'wb-mrwm2_21/AP energy L1', 1, true],
      ['switch', 'wb-mrwm2_21/K2', 2, true],
      ['sensor.power', 'wb-mrwm2_21/P L2', 2, true],
      ['sensor.energy', 'wb-mrwm2_21/AP energy L2', 2, true],
    ]);
  });
});

describe('old templates and discontinued devices', () => {
  it('still get their recipes', () => {
    expect(recipeRows('wb-ms-thls-v2_8', ['Temperature'], new Set())).toHaveLength(1);
  });
});
