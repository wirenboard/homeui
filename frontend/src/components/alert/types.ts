import type { HTMLAttributes } from 'react';
import { type SvgIconComponent } from '@/components/icon';

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
  variant?: 'info' | 'success' | 'warn' | 'danger' | 'gray';
  size?: 'default' | 'small';
  withIcon?: boolean;
  icon?: SvgIconComponent;
  onClose?: () => void;
}
