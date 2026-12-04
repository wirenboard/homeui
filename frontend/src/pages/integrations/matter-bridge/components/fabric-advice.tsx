import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { InfoIconButton } from '@/components/info-icon-button';
import { Popup } from '@/components/popup';
import { MatterBridgeAdviceActionKind } from '@/stores/matter-bridge';
import type { FabricAdviceProps } from '../types';
import { said } from '../utils';

const KNOWN_ACTIONS: string[] = Object.values(MatterBridgeAdviceActionKind);

/**
 * The words are the bridge's, in both languages, so that an advice about the habits of one app is
 * changed by a release of the bridge alone. An action this page does not know is words only.
 */
export const FabricAdvice = ({ advice, onAct }: FabricAdviceProps) => {
  const { t, i18n } = useTranslation();
  const [isOpen, setOpen] = useState(false);

  return (
    <Popup
      isOpen={isOpen}
      content={(
        <div className="matterBridge-advice">
          {advice.map((one) => (
            <div className="matterBridge-advice" key={one.code}>
              <p>{said(one.text, i18n.language)}</p>
              {onAct && one.action && KNOWN_ACTIONS.includes(one.action.kind) && (
                <Button
                  size="small"
                  variant="secondary"
                  label={said(one.action.label, i18n.language)}
                  onClick={() => {
                    setOpen(false);
                    onAct(one);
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
