import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Tooltip } from '@/components/tooltip';
import type { MatterNamedProps, NameCutProps } from './types';
import './styles.css';

// A span, not a button: a button is an atomic box, and a wrapped name would leave the mark alone on a line.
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
