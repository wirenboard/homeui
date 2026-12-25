import { Dropdown } from '@wirenboard/ui-kit';
import { useId } from 'react';
import { FormField } from '@/components/form-field';
import type { DropdownFieldProps } from '../types';

export const DropdownField = ({
  title, options, value, placeholder, onChange,
}: DropdownFieldProps) => {
  const id = useId();

  return (
    <FormField>
      <label htmlFor={id}>{title}</label>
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
