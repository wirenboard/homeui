import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import type { Option } from '@/components/dropdown';
import { configuratorStore, sortZones } from '@/stores/integrations/device-configurator';
import type { ZoneFieldProps } from '../types';
import { DropdownField } from './dropdown-field';

export const ZoneField = observer(({ value, onChange }: ZoneFieldProps) => {
  const { t } = useTranslation();
  const options: Option<string>[] = sortZones(configuratorStore.zones)
    .map((zone) => ({ label: zone.name, value: zone.id }));

  return (
    <DropdownField
      title={t('configurator.labels.group')}
      options={options}
      value={value}
      placeholder={t('configurator.labels.no-group')}
      onChange={(option) => {
        if (!option) {
          onChange('');
        } else {
          onChange(options.some(({ value }) => value === option.value)
            ? option.value
            : configuratorStore.addZone(option.value));
        }
      }}
    />
  );
});
