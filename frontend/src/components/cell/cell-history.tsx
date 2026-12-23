import classNames from 'classnames';
import { compressToEncodedURIComponent } from 'lz-string';
import { observer } from 'mobx-react-lite';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import StatsIcon from '@/assets/icons/stats.svg';
import { Icon } from '@/components/icon';
import { Tooltip } from '@/components/tooltip';
import { type CellHistoryProps } from './types';
import './styles.css';

export const CellHistory = observer(({ cell, isVisible }: CellHistoryProps) => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();

  const getChartUrl = useMemo(() => {
    const data = { c: [{ d: cell.deviceId, c: cell.controlId }] };
    const encodedUrl = encodeURIComponent(compressToEncodedURIComponent(JSON.stringify(data)));
    const search = searchParams.toString();
    return `/history/${encodedUrl}${search ? `?${search}` : ''}`;
  }, [cell, searchParams]);

  return (
    <Link to={getChartUrl} state={{ canReturn: true }} aria-label={`${t('widget.labels.graph')} ${cell.name}`}>
      <Tooltip text={t('widget.labels.graph')} placement="top-end">
        <span
          className={classNames('deviceCell-historyLink', {
            'deviceCell-historyLinkVisible' : isVisible,
          })}
        >
          <Icon icon={StatsIcon} />
        </span>
      </Tooltip>
    </Link>
  );
});
