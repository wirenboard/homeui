import { observer } from 'mobx-react-lite';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Dropdown, type Option } from '@/components/dropdown';
import { FieldLabel } from '@/components/form/field-label';
import { FormField } from '@/components/form/form-field';
import { configuratorStore, sortZones } from '@/stores/configurator';
import type { GroupFieldProps } from '../types';

export const GroupField = observer(({ value, onChange }: GroupFieldProps) => {
  const { t } = useTranslation();
  const id = useId();
  const options: Option<string>[] = sortZones(configuratorStore.zones)
    .map((zone) => ({ label: zone.name, value: zone.id }));

  return (
    <FormField>
      <FieldLabel title={t('configurator.labels.group')} inputId={id} />
      <Dropdown
        id={id}
        options={options}
        value={value || null}
        placeholder={t('configurator.labels.no-group')}
        isSearchable
        isClearable
        isCreatable
        menuPortal
        onChange={(option: Option<string>) => {
          if (!option) {
            onChange('');
          } else {
            onChange(options.some(({ value }) => value === option.value)
              ? option.value
              : configuratorStore.addZone(option.value));
          }
        }}
      />
    </FormField>
  );
});
