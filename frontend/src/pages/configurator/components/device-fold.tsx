import { useTranslation } from 'react-i18next';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronRightIcon from '@/assets/icons/chevron-right.svg';
import type { DeviceFoldProps } from '../types';
import { UNESCAPED } from '../utils';
import { TypeIcons } from './type-icons';

// Device header summary: row types, selected count and the fold button.
export const DeviceFold = ({
  title, types, picked, isFolded, onToggle,
}: DeviceFoldProps) => {
  const { t } = useTranslation();
  return (
    <span className="configurator-wbSummary">
      <TypeIcons types={types} />
      {!!picked && t('configurator.labels.wb-devices-count', { count: picked })}
      <button
        type="button"
        className="configurator-collapse"
        aria-expanded={!isFolded}
        aria-label={t('configurator.labels.toggle-device', { ...UNESCAPED, title })}
        onClick={onToggle}
      >
        {isFolded ? <ChevronRightIcon /> : <ChevronDownIcon />}
      </button>
    </span>
  );
};
