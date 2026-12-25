import { Button } from '@wirenboard/ui-kit';
import { ChevronDownIcon, ChevronUpIcon } from '@wirenboard/ui-kit/icons';
import { useTranslation } from 'react-i18next';
import type { ShowAllButtonProps } from './types';

export const ShowAllButton = ({ isExpanded, isDisabled, onToggle }: ShowAllButtonProps) => {
  const { t } = useTranslation();

  return (
    <Button
      className="daliDeviceControls-showAll"
      icon={isExpanded ? ChevronUpIcon : ChevronDownIcon}
      aria-label={t('dali.labels.all-controls')}
      aria-expanded={isExpanded}
      variant="secondary"
      size="small"
      disabled={isDisabled}
      isOutlined
      onClick={onToggle}
    />
  );
};
