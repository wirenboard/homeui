import { BooleanField, Button, Confirm, Drawer, Tag } from '@wirenboard/ui-kit';
import { TrashIcon } from '@wirenboard/ui-kit/icons';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BooleanStore, FormEditor, ShowParamCaptionContext } from '@/components/json-editor/forms';
import type { RegisterDrawerProps } from './types';

const ROW_FIELDS = ['enabled', 'topic'];

export const RegisterDrawer = observer(({ entry, onClose }: RegisterDrawerProps) => {
  const { t } = useTranslation();
  const [isRemoving, setIsRemoving] = useState(false);
  const { type, topic, item, registers } = entry;

  const renderField = (field: string) => {
    if (item.params[field].type !== 'boolean') {
      return <FormEditor param={item.params[field]} paramName={field} />;
    }
    const param = item.params[field] as BooleanStore;
    return (
      <BooleanField
        title={param.name}
        view="switch"
        value={param.value}
        onChange={(value: boolean) => param.setValue(value)}
      />
    );
  };

  return (
    <Drawer
      className="mbgate-registerDrawer"
      heading={topic}
      width={420}
      headerActions={<Tag variant="gray" title={registers.name}>{t(`mbgate.labels.types.${type}`)}</Tag>}
      footerActions={(
        <>
          <Button
            label={t('forms.remove')}
            variant="danger"
            icon={TrashIcon}
            aria-haspopup="dialog"
            isOutlined
            onClick={() => setIsRemoving(true)}
          />
          <Button label={t('mbgate.buttons.done')} onClick={onClose} />
        </>
      )}
      isOpened
      onClose={() => !isRemoving && onClose()}
    >
      <ShowParamCaptionContext.Provider value={true}>
        <div className="mbgate-registerFields">
          {Object.keys(item.params).filter((field) => !ROW_FIELDS.includes(field)).map((field) => (
            <div key={field} className={`mbgate-registerField-${field}`}>{renderField(field)}</div>
          ))}
        </div>
      </ShowParamCaptionContext.Provider>
      <Confirm
        isOpened={isRemoving}
        heading={t('forms.confirm-remove')}
        variant="danger"
        acceptLabel={t('forms.remove')}
        closeCallback={() => setIsRemoving(false)}
        confirmCallback={() => {
          registers.remove(registers.items.indexOf(item));
          onClose();
        }}
      />
    </Drawer>
  );
});
