import { useTranslation } from 'react-i18next';
import { Dropdown, type Option } from '@/components/dropdown';
import type { RoleSelectProps } from '../types';
import { roleLabel, UNESCAPED } from '../utils';

export const RoleSelect = ({
  role, isRequired, options, value, onChange,
}: RoleSelectProps) => {
  const { t } = useTranslation();

  return (
    <div className="configurator-role">
      <span className="configurator-choiceLabel">{roleLabel(role)}</span>
      <Dropdown
        options={options}
        value={value ?? null}
        placeholder={t(`configurator.labels.${isRequired ? 'choose-channel' : 'none'}`)}
        ariaLabel={t('configurator.labels.channel-for-role', { ...UNESCAPED, role: roleLabel(role) })}
        isInvalid={isRequired && !value}
        isCreatable
        isSearchable
        isClearable
        menuPortal
        onChange={(option: Option<string>) => onChange(option?.value || null)}
      />
    </div>
  );
};
