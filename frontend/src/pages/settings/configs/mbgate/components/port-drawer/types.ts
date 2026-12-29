import { type ReactElement } from 'react';
import { type OneOfStore, type StringStore } from '@/components/json-editor/forms';

export interface PortDrawerProps {
  heading: string;
  modbus: OneOfStore;
  name?: StringStore;
  conflictError: string;
  footerActions: ReactElement;
  isDirty?: boolean;
  onClose: () => void;
}
