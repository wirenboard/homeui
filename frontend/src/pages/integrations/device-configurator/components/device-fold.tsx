import { useTranslation } from 'react-i18next';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronRightIcon from '@/assets/icons/chevron-right.svg';
import { Icon, IconSize } from '@/components/icon';
import type { DeviceFoldProps } from '../types';
import { TYPE_ICONS, UNESCAPED } from '../utils';

export const DeviceFold = ({
  title, types, picked, isFolded, onToggle,
}: DeviceFoldProps) => {
  const { t } = useTranslation();
  return (
    <span className="configurator-devicesSummary">
      <span className="configurator-devicesModelIcons" aria-hidden="true">
        {Array.from(new Set(types)).map((type) => <Icon key={type} icon={TYPE_ICONS[type]} />)}
      </span>
      {!!picked && t('configurator.labels.devices-count', { count: picked })}
      <button
        type="button"
        className="configurator-collapse"
        aria-expanded={!isFolded}
        aria-label={t('configurator.labels.toggle-device', { ...UNESCAPED, title })}
        onClick={onToggle}
      >
        <Icon icon={isFolded ? ChevronRightIcon : ChevronDownIcon} size={IconSize.Small} />
      </button>
    </span>
  );
};
