import classNames from 'classnames';
import WarnIcon from '@/assets/icons/warn.svg';
import type { NamedLineProps, StatusLineProps } from './types';
import './styles.css';

/** 'ok' keeps the empty place of the sign; in a table the sign stands in the margin of `matterBridge-linesCell`. */
export const StatusLine = ({ status, children }: StatusLineProps) => (
  <span className={classNames('matterBridge-line', { 'matterBridge-lineQuiet': status === 'off' })}>
    {status === 'error'
      ? <WarnIcon className="matterBridge-sign" aria-hidden="true" />
      : <span className="matterBridge-sign" aria-hidden="true" />}
    <span>{children}</span>
  </span>
);

export const NamedLine = ({
  status, name, isFirst = false, reason, children,
}: NamedLineProps) => (
  <StatusLine status={status}>
    {reason ? (
      <>
        <span className={status === 'error' ? 'matterBridge-lineWhat' : undefined}>{name}</span>
        <span className="matterBridge-lineReason">{` — ${reason}`}</span>
      </>
    ) : (
      <>
        {!isFirst && <span className="matterBridge-lineName">{name}</span>}
        {children}
      </>
    )}
  </StatusLine>
);
