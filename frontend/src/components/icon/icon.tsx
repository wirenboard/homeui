import classNames from 'classnames';
import { IconSize, type IconProps } from './types';
import './styles.css';

export const Icon = ({ icon, size = IconSize.Medium, className, label }: IconProps) => {
  const SvgIcon = icon;

  return (
    <SvgIcon
      className={classNames('icon', className)}
      width={size}
      height={size}
      // Inline size wins over any `.parent svg { width }` rule, so the scale is the only source of size
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
};
