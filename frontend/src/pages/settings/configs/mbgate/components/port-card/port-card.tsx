import { Button, Icon } from '@wirenboard/ui-kit';
import { EditIcon, TrashIcon, WarnIcon } from '@wirenboard/ui-kit/icons';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type OneOfStore } from '@/components/json-editor/forms';
import { PortDrawer } from '../port-drawer';
import type { PortCardProps } from './types';
import './styles.css';

function getConnectionDetails(form: OneOfStore['selectedForm']) {
  if (!form) {
    return '';
  }
  const { value } = form;
  return form.params.path
    ? [value.path, value.baud_rate, `${value.data_bits}${value.parity}${value.stop_bits}`].filter(Boolean).join(', ')
    : `${value.host ?? ''}:${value.port ?? ''}`;
}

export const PortCard = observer(({ modbus, name, conflictError, onDelete }: PortCardProps) => {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const { optionsStore, selectedForm } = modbus;
  const closeDrawer = () => setIsEditing(false);

  return (
    <div className="mbgate-card mbgate-portCard">
      <div className="mbgate-portCardInfo">
        <b>{`Modbus ${selectedForm ? optionsStore.selectedOption.label : ''}`}</b>
        <span>
          {getConnectionDetails(selectedForm)}
          {modbus.hasErrors && (
            <Icon icon={WarnIcon} className="mbgate-errorMark" label={t('mbgate.errors.invalid-values')} />
          )}
        </span>
      </div>
      <div className="mbgate-portCardActions">
        {onDelete && (
          <Button
            label={t('mbgate.buttons.delete-port')}
            variant="danger"
            size="small"
            icon={TrashIcon}
            aria-haspopup="dialog"
            isOutlined
            onClick={onDelete}
          />
        )}
        <Button
          label={t('mbgate.buttons.configure')}
          variant="secondary"
          size="small"
          icon={EditIcon}
          aria-haspopup="dialog"
          onClick={() => setIsEditing(true)}
        />
      </div>
      {isEditing && (
        <PortDrawer
          heading={t('mbgate.labels.port-settings')}
          modbus={modbus}
          name={name}
          conflictError={conflictError}
          footerActions={<Button label={t('mbgate.buttons.done')} onClick={closeDrawer} />}
          onClose={closeDrawer}
        />
      )}
    </div>
  );
});
