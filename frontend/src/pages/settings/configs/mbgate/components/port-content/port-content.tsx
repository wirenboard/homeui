import { Alert } from '@wirenboard/ui-kit';
import { MakeFormFields } from '@/components/json-editor/forms';
import { PortCard } from '../port-card';
import type { PortContentProps } from './types';

export const PortContent = ({ params, conflictError, onDelete }: PortContentProps) => (
  <div className="mbgate-portContent">
    {conflictError && <Alert variant="danger">{conflictError}</Alert>}
    <PortCard
      modbus={params.modbus}
      name={params.name}
      conflictError={conflictError}
      onDelete={onDelete}
    />
    {MakeFormFields([['registers', params.registers]])}
  </div>
);
