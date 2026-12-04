import { useTranslation } from 'react-i18next';
import type { Option } from '@/components/dropdown';
import i18n from '@/i18n/config';
import { cellType } from '@/stores/devices';
import type { UnitFieldProps } from '../types';
import { DropdownField } from './dropdown-field';

// Units missing from both cell types and units dictionaries.
const EXTRA_UNITS = ['%', 'ppb', 'ms', 'K', 'kW', 'dBA'];

// Unit codes from cell types and units dictionaries of all languages.
const UNIT_CODES = Array.from(new Set([
  ...EXTRA_UNITS,
  ...Array.from(cellType.values()).map((entry) => entry.units).filter(Boolean),
  ...Object.keys(i18n.store.data)
    .flatMap((lng) => Object.keys(i18n.getResourceBundle(lng, i18n.options.defaultNS as string)?.units ?? {})),
]));

export const UnitField = ({ value, onChange }: UnitFieldProps) => {
  const { t } = useTranslation();
  const options: Option<string>[] = UNIT_CODES.map((unit) => {
    const label = t(`units.${unit}`, unit);
    return { label: label === unit ? unit : `${label} (${unit})`, value: unit };
  });

  return (
    <DropdownField
      title={t('configurator.labels.unit')}
      options={options}
      value={value}
      placeholder={t('configurator.labels.unit-placeholder')}
      onChange={(option) => onChange(option?.value ?? '')}
    />
  );
};
