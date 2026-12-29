import { Button, Icon, Switch, TableCell, TableRow, Tag } from '@wirenboard/ui-kit';
import { ChevronRightIcon, WarnIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { type BooleanStore } from '@/components/json-editor/forms';
import { getDataDescription, getRegisterAddress, splitTopic } from './entries';
import type { RegisterRowProps } from './types';

export const RegisterRow = observer(({ entry, isMobile, onEdit }: RegisterRowProps) => {
  const { t } = useTranslation();
  const { type, topic, item, registers } = entry;
  const { device, control } = splitTopic(topic);
  const typeLabel = t(`mbgate.labels.types.${type}`);
  const enabled = item.params.enabled as BooleanStore;

  return (
    <TableRow className={classNames('mbgate-registerRow', { 'mbgate-registerRowDisabled': !enabled.value })}>
      <TableCell className="mbgate-registerSwitch">
        <Switch
          value={enabled.value}
          ariaLabel={`${enabled.name} ${topic}`}
          onChange={(value) => enabled.setValue(value)}
        />
      </TableCell>
      <TableCell className="mbgate-registerTopic" onClick={onEdit}>
        <div className="mbgate-registerControl">
          {control}
          {item.hasErrors && (
            <Icon icon={WarnIcon} className="mbgate-errorMark" label={t('mbgate.errors.invalid-values')} />
          )}
        </div>
        <div className="mbgate-registerDevice">{device}</div>
      </TableCell>
      {!isMobile && (
        <TableCell onClick={onEdit}>
          <Tag variant="gray" title={registers.name}>{typeLabel}</Tag>
        </TableCell>
      )}
      <TableCell className="mbgate-registerAddress" onClick={onEdit}>
        {getRegisterAddress(item)}
        {isMobile && <div className="mbgate-registerDevice">{typeLabel}</div>}
      </TableCell>
      {!isMobile && (
        <TableCell className="mbgate-registerData" onClick={onEdit}>{getDataDescription(item, t)}</TableCell>
      )}
      <TableCell className="mbgate-registerEdit">
        <Button
          aria-label={`${t('common.buttons.edit')} ${topic}`}
          aria-haspopup="dialog"
          variant="unaccented"
          size="small"
          icon={ChevronRightIcon}
          isOutlined
          onClick={onEdit}
        />
      </TableCell>
    </TableRow>
  );
});
