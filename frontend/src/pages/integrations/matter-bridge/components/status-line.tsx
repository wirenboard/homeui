import classNames from 'classnames';
import WarnIcon from '@/assets/icons/warn.svg';
import type { NamedLineProps, StatusLineProps } from '../types';

/**
 * The triangle of 'error' is the only sign this page draws; 'ok' keeps its empty place, so every
 * line starts at one level; 'off' is grey. In a table the place of the sign is the margin of the
 * column (`matter-linesCell`), so the words stand under its heading.
 */
export const StatusLine = ({ status, children }: StatusLineProps) => (
  <span className={classNames('matter-line', { 'matter-lineQuiet': status === 'off' })}>
    {status === 'error'
      ? <WarnIcon className="matter-sign" aria-hidden="true" />
      : <span className="matter-sign" aria-hidden="true" />}
    <span>{children}</span>
  </span>
);

/** "name — reason", or the name in grey and the value beside it. */
export const NamedLine = ({
  status, name, isFirst = false, reason, children,
}: NamedLineProps) => (
  <StatusLine status={status}>
    {reason ? (
      <>
        <span className={status === 'error' ? 'matter-lineWhat' : undefined}>{name}</span>
        <span className="matter-lineReason">{` — ${reason}`}</span>
      </>
    ) : (
      <>
        {!isFirst && <span className="matter-lineName">{name}</span>}
        {children}
      </>
    )}
  </StatusLine>
);
