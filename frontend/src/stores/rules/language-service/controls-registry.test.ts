// @vitest-environment happy-dom
import Cell from '@/stores/devices/cell';
import type { CellType } from '@/stores/devices/cell-type';
import { buildControlsRegistry } from './controls-registry';

const createCell = (id: string, type: string, value = '') => {
  const cell = new Cell(id, vi.fn());
  cell.receiveValue(value);
  cell.setType(type as CellType);
  return cell;
};

describe('buildControlsRegistry', () => {
  test('declares the controls that rules can use', () => {
    expect(buildControlsRegistry([
      createCell('wb/a "b"', 'switch'),
      createCell('system__x/y', 'text'),
      new Cell('wb/new', vi.fn()),
    ])).toBe('interface WbControls {\n  "wb/a \\"b\\"": "switch";\n}\n');
  });

  test('keeps a custom type, though homeui shows its number as a value', () => {
    const cell = createCell('x/custom', 'my_type', '5');
    expect(cell.type).toBe('value');
    expect(buildControlsRegistry([cell])).toContain('"x/custom": "my_type"');
  });
});
