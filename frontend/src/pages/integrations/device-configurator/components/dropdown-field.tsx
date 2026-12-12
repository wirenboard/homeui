import { useId } from 'react';
import { Dropdown } from '@/components/dropdown';
import { FieldLabel } from '@/components/form/field-label';
import { FormField } from '@/components/form/form-field';
import type { DropdownFieldProps } from '../types';

export const DropdownField = ({
  title, options, value, placeholder, onChange,
}: DropdownFieldProps) => {
  const id = useId();

  return (
    <FormField>
      <FieldLabel title={title} inputId={id} />
      <Dropdown
        id={id}
        options={options}
        value={value || null}
        placeholder={placeholder}
        isSearchable
        isClearable
        isCreatable
        menuPortal
        onChange={onChange}
      />
    </FormField>
  );
};
