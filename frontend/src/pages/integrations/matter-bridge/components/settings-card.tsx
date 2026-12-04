import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Switch } from '@/components/switch';
import type { SettingsCardProps } from '../types';

/**
 * The pairing code lives here and not beside the button that adds a fabric: changing it is rare and
 * has a cost, and next to the main action it looked like a part of adding.
 */
export const SettingsCard = ({
  settings, isSaving, hasFailed, onChange, fixed, canChangeCode, isOffline, isCodeBusy, onNewCode,
}: SettingsCardProps) => {
  const { t } = useTranslation();
  const labelId = useId();
  const hintId = useId();
  const partsLabelId = useId();
  const partsHintId = useId();
  const journalLabelId = useId();
  const journalHintId = useId();
  const isPartsFixed = fixed.includes('parts_apart');

  return (
    <Card className="matterBridge-card" heading={t('matter-bridge.labels.settings')}>
      <div className="matterBridge-setting">
        <div className="matterBridge-settingText">
          <span id={labelId} className="matterBridge-settingLabel">{t('matter-bridge.labels.name-in-model')}</span>
          <p id={hintId} className="matterBridge-settingHint">{t('matter-bridge.labels.name-in-model-hint')}</p>
        </div>
        <Switch
          value={settings.name_in_model}
          isDisabled={isSaving}
          ariaLabelledby={labelId}
          ariaDescribedby={hintId}
          onChange={(value) => onChange({ name_in_model: value })}
        />
      </div>
      <div className="matterBridge-setting">
        <div className="matterBridge-settingText">
          <span id={partsLabelId} className="matterBridge-settingLabel">{t('matter-bridge.labels.parts-apart')}</span>
          <p id={partsHintId} className="matterBridge-settingHint">
            {t('matter-bridge.labels.parts-apart-hint')}
            {isPartsFixed && ` ${t('matter-bridge.labels.setting-fixed')}`}
          </p>
        </div>
        <Switch
          value={settings.parts_apart}
          isDisabled={isSaving || isPartsFixed}
          ariaLabelledby={partsLabelId}
          ariaDescribedby={partsHintId}
          onChange={(value) => onChange({ parts_apart: value })}
        />
      </div>
      <div className="matterBridge-setting">
        <div className="matterBridge-settingText">
          <span id={journalLabelId} className="matterBridge-settingLabel">
            {t('matter-bridge.labels.detailed-journal')}
          </span>
          <p id={journalHintId} className="matterBridge-settingHint">
            {t('matter-bridge.labels.detailed-journal-hint')}
          </p>
        </div>
        <Switch
          value={settings.detailed_journal}
          isDisabled={isSaving}
          ariaLabelledby={journalLabelId}
          ariaDescribedby={journalHintId}
          onChange={(value) => onChange({ detailed_journal: value })}
        />
      </div>
      {hasFailed && <p className="matterBridge-dialogError">{t('matter-bridge.labels.settings-failed')}</p>}
      <div className="matterBridge-setting">
        <div className="matterBridge-settingText">
          <span className="matterBridge-settingLabel">{t('matter-bridge.labels.pairing-code')}</span>
          <p className="matterBridge-settingHint">
            {t(isOffline
              ? 'matter-bridge.labels.pairing-code-offline'
              : canChangeCode ? 'matter-bridge.labels.pairing-code-hint' : 'matter-bridge.labels.pairing-code-busy')}
          </p>
        </div>
        {canChangeCode && !isOffline && (
          <Button
            size="small"
            variant="secondary"
            label={t('matter-bridge.buttons.new-code')}
            disabled={isCodeBusy}
            onClick={onNewCode}
          />
        )}
      </div>
    </Card>
  );
};
