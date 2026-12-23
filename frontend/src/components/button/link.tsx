import classNames from 'classnames';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/icon';
import { Loader } from '@/components/loader';
import { getButtonIconSize } from './icon-size';
import { type ButtonLinkProps } from './types';
import './styles.css';

export const ButtonLink = ({
  className, icon, label, isOutlined, isLoading, size = 'default', variant = 'primary', ...rest
}: ButtonLinkProps) => (
  <Link
    to={rest.to}
    className={classNames('button', className, {
      'button-l': size === 'large',
      'button-m': size === 'default',
      'button-s': size === 'small',
      'button-primary': variant === 'primary',
      'button-secondary': variant === 'secondary',
      'button-danger': variant === 'danger',
      'button-unaccented': variant === 'unaccented',
      'button-warn': variant === 'warn',
      'button-outlined': isOutlined,
    })}
    {...rest}
  >
    {isLoading && <Loader className="button-loader" />}
    {!!icon && (
      <span
        className={classNames('button-icon', { 'button-loading': isLoading })}
        aria-hidden="true"
      >
        <Icon icon={icon} size={getButtonIconSize({ label, size, isOutlined })} />
      </span>
    )}
    {!!label && <span className={classNames('button-text', { 'button-loading': isLoading })}>{label}</span>}
  </Link>
);
