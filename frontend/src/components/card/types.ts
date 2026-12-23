import type { ReactElement } from 'react';
import { type SvgIconComponent } from '@/components/icon';

export interface CardAction {
  title: string;
  action?: (_args: unknown | unknown[]) => void;
  url?: (_id?: string) => string;
  isPopupAction?: boolean;
  icon: SvgIconComponent;
  disabled?: boolean;
}

export interface CardProps {
  id?: string;
  className?: string;
  heading: string | ReactElement;
  actions?: CardAction[];
  indicator?: ReactElement;
  toggleBody?: () => void;
  isBodyVisible?: boolean;
  variant?: 'primary' | 'secondary' | 'tertiary';
  withError?: boolean;
  hasStickyHeader?: boolean;
}
