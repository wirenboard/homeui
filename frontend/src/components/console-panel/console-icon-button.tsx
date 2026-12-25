import { Icon, Tooltip } from '@wirenboard/ui-kit';
import classNames from 'classnames';
import type { ConsoleIconButtonProps } from './types';

/** Tooltip-wrapped icon button matching the console header button style. */
export const ConsoleIconButton = ({ icon, tooltip, active, disabled, onClick }: ConsoleIconButtonProps) => (
  <Tooltip text={tooltip}>
    <button
      className="consolePanel-button"
      aria-label={tooltip}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon icon={icon} className={classNames({ 'consolePanel-iconActive': active })} />
    </button>
  </Tooltip>
);
