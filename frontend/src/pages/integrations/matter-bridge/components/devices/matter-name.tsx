import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Tooltip } from '@/components/tooltip';
import type { MatterNamedProps, NameCutProps } from './types';
import './styles.css';

// A touch screen has no hover: there the reason opens by a tap and stays until a tap elsewhere.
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

/** The mark stands beside the link and not in it: a button inside a link is neither of them. */
export const MatterNamed = ({ matterName, fullName, children }: MatterNamedProps) => (
  matterName?.name_cut ? (
    <div className="matterBridge-named">
      {children}
      <NameCut fullName={fullName} />
    </div>
  ) : <>{children}</>
);
