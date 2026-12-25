import { type ButtonProps } from '@wirenboard/ui-kit';

export interface UploadButtonProps {
  label: string;
  variant: ButtonProps['variant'];
  onClick: () => void;
  disabled?: boolean;
}
