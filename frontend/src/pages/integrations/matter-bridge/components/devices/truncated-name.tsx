import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Tooltip } from '@/components/tooltip';
import type { TruncatedNameProps, TruncationMarkProps } from './types';
import './styles.css';

// Use a span, not a button: a line can break before a button, and the mark would stand alone on the next line.
const TruncationMark = ({ fullName }: TruncationMarkProps) => {
  const { t } = useTranslation();
  const hasNoHover = useMediaQuery({ query: '(hover: none)' });
  return (
    <Tooltip
      text={t('matter-bridge.labels.name-truncated', { name: fullName })}
      trigger={hasNoHover ? 'click' : 'hover'}
      autoClose={false}
      placement="top-start"
    >
      <span
        role="button"
        tabIndex={0}
        className="matterBridge-nameCut"
        aria-label={t('matter-bridge.labels.name-truncated-mark')}
      >
        …
      </span>
    </Tooltip>
  );
};

export const TruncatedName = ({ matterName, fullName, children }: TruncatedNameProps) => (
  matterName?.name_truncated ? (
    <div className="matterBridge-named">
      {children}
      <TruncationMark fullName={fullName} />
    </div>
  ) : <>{children}</>
);
