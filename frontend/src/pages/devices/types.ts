import { type CardAction } from '@wirenboard/ui-kit';

export interface DevicesViewPrefs {
  columns: number | null;
  order: string[][] | null;
}

export interface DeviceCardProps {
  deviceId: string;
  actions: CardAction[];
}
