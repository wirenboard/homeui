import { useTranslation } from 'react-i18next';
import { Dropdown, type Option } from '@/components/dropdown';
import type { AddMenuAction, AddMenuProps } from '../types';

export const AddMenu = ({ size, onAddEmpty, onAddFromController }: AddMenuProps) => {
  const { t } = useTranslation();
  const options: Option<AddMenuAction>[] = [
    { label: t('configurator.buttons.add-empty'), value: 'empty' },
    { label: t('configurator.buttons.add-from-controller'), value: 'controller' },
  ];

  return (
    <Dropdown
      className="configurator-addMenu"
      size={size}
      value={null}
      options={options}
      placeholder={t('configurator.buttons.add')}
      ariaLabel={t('configurator.buttons.add')}
      isButton
      onChange={(option: Option<AddMenuAction>) => {
        if (option?.value === 'empty') {
          onAddEmpty();
        } else if (option?.value === 'controller') {
          onAddFromController();
        }
      }}
    />
  );
};
