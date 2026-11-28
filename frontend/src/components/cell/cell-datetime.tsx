import { format } from 'date-fns';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { DateTimePicker } from '@/components/datetime-picker';
import { Tooltip } from '@/components/tooltip';
import { getLanguage } from '@/i18n/languages';
import { copyToClipboard } from '@/utils/clipboard';
import { CellHistory } from './cell-history';
import { type CellDateTimeProps } from './types';
import './styles.css';

const localTimeToDate = (localTime: number): Date => {
  const d = new Date(localTime * 1000);
  return new Date(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  );
};

const dateToLocalTime = (date: Date): number =>
  Math.floor(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  ) / 1000);

export const CellDateTime = observer(({ cell, isReadOnly, isDisabled, hideHistory, hideCopy }: CellDateTimeProps) => {
  const { t, i18n } = useTranslation();
  const dateFormat = `${getLanguage(i18n.language).dateFormat} HH:mm`;

  return (
    <div className="deviceCell-textWrapper">
      {!hideHistory && <CellHistory cell={cell} />}

      {cell.readOnly
        ? (
          hideCopy ? (
            <div className="deviceCell-text deviceCell-textStatic deviceCell-noClick">
              {format(localTimeToDate(cell.value as number || 0), dateFormat)}
            </div>
          ) : (
            <Tooltip
              text={<span><b>'{cell.value}'</b> {t('widget.labels.copy')}</span>}
              placement="top-end"
              trigger="click"
            >
              <div className="deviceCell-text" onClick={() => copyToClipboard(cell.value as string)}>
                {format(localTimeToDate(cell.value as number || 0), dateFormat)}
              </div>
            </Tooltip>
          )
        )
        : (
          <DateTimePicker
            size="small"
            value={localTimeToDate(cell.value as number)}
            disabled={cell.readOnly || isReadOnly || isDisabled}
            isInvalid={!!cell.error}
            ariaLabel={cell.name}
            withSeconds
            onChange={(value: Date) => {
              cell.value = value ? dateToLocalTime(value) : 0;
            }}
          />
        )}
    </div>
  );
});
