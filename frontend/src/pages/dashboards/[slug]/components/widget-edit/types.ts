import { type Option } from '@wirenboard/ui-kit';
import { type Widget } from '@/stores/dashboards/widget';
import { type Cell, type Device } from '@/stores/devices';

export interface CellSimple {
  id: string;
  name: string;
  type: string;
  readOnly?: boolean;
  extra: {
    invert?: boolean;
  };
}

export interface WidgetEditProps {
  widget: Widget;
  cells: Map<string, Cell | CellSimple>;
  devices?: Map<string, Device>;
  isOpened: boolean;
  topics: Option<string>[];
  onClose: () => void;
  onSave: (data: any) => void;
}
