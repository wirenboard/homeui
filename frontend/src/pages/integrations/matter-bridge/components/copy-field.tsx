import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import CopyIcon from '@/assets/icons/copy.svg';
import { Button } from '@/components/button';
import { useCopy } from '../hooks';
import type { CopyFieldProps } from '../types';

/** Both the value and the button beside it copy: a person reaches for the code itself as often as for the button. */
export const CopyField = ({ label, text, value }: CopyFieldProps) => {
  const { t } = useTranslation();
  const [isCopied, copy] = useCopy(() => value);

  return (
    <div className="matter-field">
      <span className="matter-fieldLabel">{label}</span>
      <div className="matter-fieldValue">
        <button type="button" className="matter-fieldText" onClick={copy}>{text}</button>
        <Button
          variant="secondary"
          icon={isCopied ? <CheckIcon /> : <CopyIcon />}
          label={t(isCopied ? 'matter.buttons.copied' : 'matter.buttons.copy')}
          aria-label={`${t('matter.buttons.copy')}: ${label}`}
          onClick={copy}
        />
        {/* The button changes for the eye; this says the same to a screen reader. */}
        <span className="sr-only" role="status">{isCopied ? t('matter.labels.copied') : ''}</span>
      </div>
    </div>
  );
};
