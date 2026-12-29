import { Alert, Drawer } from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { FormSelect, MakeFormFields } from '@/components/json-editor/forms';
import type { PortDrawerProps } from './types';
import './styles.css';

export const PortDrawer = observer(({
  heading, modbus, name, conflictError, footerActions, isDirty, onClose,
}: PortDrawerProps) => (
  <Drawer
    heading={heading}
    width={420}
    footerActions={footerActions}
    isDirty={isDirty}
    isOpened
    onClose={onClose}
  >
    <div className="mbgate-portFields">
      {conflictError && <Alert variant="danger">{conflictError}</Alert>}
      {name && MakeFormFields([['name', name]])}
      <FormSelect store={modbus.optionsStore} />
      {modbus.selectedForm && MakeFormFields(Object.entries(modbus.selectedForm.params))}
    </div>
  </Drawer>
));
