import { type PropsWithChildren } from 'react';
import type { FormFieldProps } from './types';
import './styles.css';

// @wirenboard/ui-kit exports only complete fields (StringField, OptionsField), not a wrapper for a custom input.
export const FormField = ({ children, error }: PropsWithChildren<FormFieldProps>) => (
  <div className="formField">
    {children}
    {!!error && <p className="formField-error">{error}</p>}
  </div>
);
