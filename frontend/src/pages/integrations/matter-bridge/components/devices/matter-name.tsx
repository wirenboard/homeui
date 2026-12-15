import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Tooltip } from '@/components/tooltip';
import type { MatterNamedProps, NameCutProps } from './types';
import './styles.css';

// Use a span, not a button: a line can break before a button, and the mark would stand alone on the next line.
const NameCut = ({ fullName }: NameCutProps) => {
  const { t } = useTranslation();
  const hasNoHover = useMediaQuery({ query: '(hover: none)' });
  return (
    <Tooltip
      text={t('matter-bridge.labels.name-cut', { name: fullName })}
      trigger={hasNoHover ? 'click' : 'hover'}
      autoClose={false}
      placement="top-start"
    >
      <span
        role="button"
        tabIndex={0}
        className="matterBridge-nameCut"
        aria-label={t('matter-bridge.labels.name-cut-mark')}
      >
        …
      </span>
    </Tooltip>
  );
};

export const MatterNamed = ({ matterName, fullName, children }: MatterNamedProps) => (
  matterName?.name_cut ? (
    <div className="matterBridge-named">
      {children}
      <NameCut fullName={fullName} />
    </div>
  ) : <>{children}</>
);
