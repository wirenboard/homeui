import { type OneOfStore, type StringStore } from '@/components/json-editor/forms';

export interface PortCardProps {
  modbus: OneOfStore;
  name?: StringStore;
  conflictError: string;
  onDelete?: () => void;
}
