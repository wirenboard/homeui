import classNames from 'classnames';
import type { ModelChipProps } from '../types';

// Model chip with a device count; button classes are set by hand since Button takes only a string label.
export const ModelChip = ({
  label, count, isActive, onClick,
}: ModelChipProps) => (
  <button
    type="button"
    className={classNames('button button-s configurator-modelChip', isActive ? 'button-primary' : 'button-secondary')}
    aria-pressed={isActive}
    onClick={onClick}
  >
    {label}
    <span className="configurator-modelCount">{count}</span>
  </button>
);
