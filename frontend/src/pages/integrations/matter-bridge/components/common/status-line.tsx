import { Icon } from '@wirenboard/ui-kit';
import { WarnIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import type { NamedLineProps, StatusLineProps } from './types';
import './styles.css';

export const StatusLine = ({ status, children }: StatusLineProps) => (
  <span className={classNames('matterBridge-line', { 'matterBridge-lineQuiet': status === 'off' })}>
    {status === 'error'
      ? <Icon icon={WarnIcon} className="matterBridge-sign" />
      : <span className="matterBridge-sign matterBridge-signPlaceholder" aria-hidden="true" />}
    <span>{children}</span>
  </span>
);

export const NamedLine = ({
  status, name, isNameHidden = false, reason, children,
}: NamedLineProps) => (
  <StatusLine status={status}>
    {reason ? (
      <>
        <span className={status === 'error' ? 'matterBridge-lineWhat' : undefined}>{name}</span>
        <span className="matterBridge-lineReason">{` — ${reason}`}</span>
      </>
    ) : (
      <>
        {!isNameHidden && <span className="matterBridge-lineName">{name}</span>}
        {children}
      </>
    )}
  </StatusLine>
);
