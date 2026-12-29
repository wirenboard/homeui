import { Alert } from '@wirenboard/ui-kit';
import { MakeFormFields } from '@/components/json-editor/forms';
import { PortCard } from '../port-card';

interface PortContentProps {
  params: Record<string, any>;
  conflictError: string;
  onDelete?: () => void;
}

export const PortContent = ({ params, conflictError, onDelete }: PortContentProps) => (
  <div className="mbgate-portContent">
    {conflictError && <Alert variant="danger" role="alert">{conflictError}</Alert>}
    <PortCard
      modbus={params.modbus}
      name={params.name}
      conflictError={conflictError}
      onDelete={onDelete}
    />
    {MakeFormFields([['registers', params.registers]])}
  </div>
);
