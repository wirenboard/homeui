import type { Device } from '@/stores/devices';
import type { WidgetCell } from './types';

export const WHOLE_DEVICE_CELL_TYPE = 'device';

const NO_EXTRA: WidgetCell['extra'] = {};

export function expandWidgetCells(widgetCells: WidgetCell[], devices: Map<string, Device>): WidgetCell[] {
  const listedIds = new Set(widgetCells.map((cell) => cell.id));

  return widgetCells.flatMap<WidgetCell>((widgetCell) => {
    const device = widgetCell.type === WHOLE_DEVICE_CELL_TYPE && devices?.get(widgetCell.id);
    if (!device) {
      return widgetCell;
    }
    return device.visibleCells
      .filter((cell) => !listedIds.has(cell.id))
      .map((cell) => ({
        id: cell.id,
        name: cell.name,
        type: cell.type,
        readOnly: widgetCell.readOnly,
        extra: NO_EXTRA,
      }));
  });
}
