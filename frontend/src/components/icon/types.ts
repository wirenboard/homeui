import type { ComponentType, SVGProps } from 'react';

export enum IconSize {
  XSmall = 12,
  Small = 14,
  Medium = 18,
  Large = 24,
}

export type SvgIconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export interface IconProps {
  icon: SvgIconComponent;
  size?: IconSize;
  className?: string;
  label?: string;
}
