import type { FieldLabelProps } from './types';

export const FieldLabel = ({ title, inputId }: FieldLabelProps) => (
  <label htmlFor={inputId}>{title}</label>
);
