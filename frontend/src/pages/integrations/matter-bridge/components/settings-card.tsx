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
    <Card className="matter-card" heading={t('matter.labels.settings')}>
      <div className="matter-setting">
        <div className="matter-settingText">
          <span id={labelId} className="matter-settingLabel">{t('matter.labels.name-in-model')}</span>
          <p id={hintId} className="matter-settingHint">{t('matter.labels.name-in-model-hint')}</p>
        </div>
        <Switch
          value={settings.name_in_model}
          isDisabled={isSaving}
          ariaLabelledby={labelId}
          ariaDescribedby={hintId}
          onChange={(value) => onChange({ name_in_model: value })}
        />
      </div>
      <div className="matter-setting">
        <div className="matter-settingText">
          <span id={partsLabelId} className="matter-settingLabel">{t('matter.labels.parts-apart')}</span>
          <p id={partsHintId} className="matter-settingHint">
            {t('matter.labels.parts-apart-hint')}
            {isPartsFixed && ` ${t('matter.labels.setting-fixed')}`}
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
      <div className="matter-setting">
        <div className="matter-settingText">
          <span id={journalLabelId} className="matter-settingLabel">{t('matter.labels.detailed-journal')}</span>
          <p id={journalHintId} className="matter-settingHint">{t('matter.labels.detailed-journal-hint')}</p>
        </div>
        <Switch
          value={settings.detailed_journal}
          isDisabled={isSaving}
          ariaLabelledby={journalLabelId}
          ariaDescribedby={journalHintId}
          onChange={(value) => onChange({ detailed_journal: value })}
        />
      </div>
      {hasFailed && <p className="matter-dialogError">{t('matter.labels.settings-failed')}</p>}
      <div className="matter-setting">
        <div className="matter-settingText">
          <span className="matter-settingLabel">{t('matter.labels.pairing-code')}</span>
          <p className="matter-settingHint">
            {t(isOffline
              ? 'matter.labels.pairing-code-offline'
              : canChangeCode ? 'matter.labels.pairing-code-hint' : 'matter.labels.pairing-code-busy')}
          </p>
        </div>
        {canChangeCode && !isOffline && (
          <Button
            size="small"
            variant="secondary"
            label={t('matter.buttons.new-code')}
            disabled={isCodeBusy}
            onClick={onNewCode}
          />
        )}
      </div>
    </Card>
  );
};
