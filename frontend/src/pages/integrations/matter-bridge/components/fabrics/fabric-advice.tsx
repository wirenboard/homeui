import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { InfoIconButton } from '@/components/info-icon-button';
import { Popup } from '@/components/popup';
import { inPageLanguage } from '../../utils';
import { isKnownAdviceAction } from './advice-actions';
import type { FabricAdviceProps } from './types';
import './styles.css';

export const FabricAdvice = ({ advice, onAdviceAction }: FabricAdviceProps) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setOpen] = useState(false);

  return (
    <Popup
      isOpen={isOpen}
      content={(
        <div className="matterBridge-advice">
          {advice.map((one) => (
            <div className="matterBridge-advice" key={one.code}>
              <p>{inPageLanguage(one.text, i18n.language)}</p>
              {onAdviceAction && one.action && isKnownAdviceAction(one.action.kind) && (
                <Button
                  size="small"
                  variant="secondary"
                  label={inPageLanguage(one.action.label, i18n.language)}
                  onClick={() => {
                    setOpen(false);
                    onAdviceAction(one);
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}
      onOpenChange={setOpen}
    >
      <InfoIconButton aria-label={t('matter-bridge.buttons.advice')} />
    </Popup>
  );
};
