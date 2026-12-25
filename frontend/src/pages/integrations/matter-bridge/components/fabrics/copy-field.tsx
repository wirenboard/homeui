import { Button } from '@wirenboard/ui-kit';
import { CheckIcon, CopyIcon } from '@wirenboard/ui-kit/icons';
import { useTranslation } from 'react-i18next';
import { useCopy } from '../../hooks';
import { CopiedStatus } from '../common';
import type { CopyFieldProps } from './types';
import './styles.css';

export const CopyField = ({ label, shownText, copiedValue }: CopyFieldProps) => {
  const { t } = useTranslation();
  const [isCopied, copy] = useCopy(() => copiedValue);

  return (
    <div className="matterBridge-field">
      <span className="matterBridge-fieldLabel">{label}</span>
      <div className="matterBridge-fieldValue">
        <button type="button" className="matterBridge-fieldText" onClick={copy}>{shownText}</button>
        <Button
          variant="secondary"
          icon={isCopied ? CheckIcon : CopyIcon}
          label={t(isCopied ? 'matter-bridge.buttons.copied' : 'matter-bridge.buttons.copy')}
          aria-label={`${t('matter-bridge.buttons.copy')}: ${label}`}
          onClick={copy}
        />
        <CopiedStatus isCopied={isCopied} />
      </div>
    </div>
  );
};
