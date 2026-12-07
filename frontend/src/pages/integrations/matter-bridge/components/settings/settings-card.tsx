import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Switch } from '@/components/switch';
import { NewCodeDialog } from './new-code-dialog';
import { PartsApartDialog } from './parts-apart-dialog';
import type { SettingsCardProps, SettingSwitchProps } from './types';
import '../common/styles.css';
import './styles.css';

const SettingSwitch = ({ label, hint, value, isDisabled, onChange }: SettingSwitchProps) => {
  const labelId = useId();
  const hintId = useId();

  return (
    <div className="matterBridge-setting">
      <div className="matterBridge-settingText">
        <span id={labelId} className="matterBridge-settingLabel">{label}</span>
        <p id={hintId} className="matterBridge-settingHint">{hint}</p>
      </div>
      <Switch
        value={value}
        isDisabled={isDisabled}
        ariaLabelledby={labelId}
        ariaDescribedby={hintId}
        onChange={onChange}
      />
    </div>
  );
};

// The code is changed here, not beside the button that adds a fabric: it is rare, costly and not part of adding.
export const SettingsCard = ({
  settings, isSaving, hasSettingsFailed, onChange, fixed, canChangeCode, isBridgeOffline, isCodeBusy,
  exposedDevices = 0, formLock = null,
}: SettingsCardProps) => {
  const { t } = useTranslation();
  const isPartsFixed = fixed.includes('parts_apart');
  const [isCodeDialogOpened, setCodeDialogOpened] = useState(false);
  // The form asked for, until the dialog is answered: every device of several parts becomes another one.
  const [partsApartWanted, setPartsApartWanted] = useState<boolean | null>(null);

  return (
    <Card className="matterBridge-card" heading={t('matter-bridge.labels.settings')}>
      <SettingSwitch
        label={t('matter-bridge.labels.export-new-devices')}
        hint={t('matter-bridge.labels.export-new-devices-hint')}
        value={settings.export_new_devices}
        isDisabled={isSaving}
        onChange={(value) => onChange({ export_new_devices: value })}
      />
      <SettingSwitch
        label={t('matter-bridge.labels.name-in-model')}
        hint={t('matter-bridge.labels.name-in-model-hint')}
        value={settings.name_in_model}
        isDisabled={isSaving}
        onChange={(value) => onChange({ name_in_model: value })}
      />
      <SettingSwitch
        label={t('matter-bridge.labels.parts-apart')}
        hint={(
          <>
            {t('matter-bridge.labels.parts-apart-hint')}
            {isPartsFixed && ` ${t('matter-bridge.labels.setting-fixed')}`}
            {!isPartsFixed && formLock && ` ${t(`matter-bridge.labels.parts-apart-${formLock}`)}`}
          </>
        )}
        value={settings.parts_apart}
        isDisabled={isSaving || isPartsFixed || Boolean(formLock)}
        onChange={setPartsApartWanted}
      />
      <SettingSwitch
        label={t('matter-bridge.labels.detailed-journal')}
        hint={t('matter-bridge.labels.detailed-journal-hint')}
        value={settings.detailed_journal}
        isDisabled={isSaving}
        onChange={(value) => onChange({ detailed_journal: value })}
      />
      {hasSettingsFailed && <p className="matterBridge-dialogError">{t('matter-bridge.labels.settings-failed')}</p>}
      <div className="matterBridge-setting">
        <div className="matterBridge-settingText">
          <span className="matterBridge-settingLabel">{t('matter-bridge.labels.pairing-code')}</span>
          <p className="matterBridge-settingHint">
            {t(isBridgeOffline
              ? 'matter-bridge.labels.pairing-code-offline'
              : canChangeCode ? 'matter-bridge.labels.pairing-code-hint' : 'matter-bridge.labels.pairing-code-busy')}
          </p>
        </div>
        {canChangeCode && !isBridgeOffline && (
          <Button
            size="small"
            variant="secondary"
            label={t('matter-bridge.buttons.new-code')}
            disabled={isCodeBusy}
            onClick={() => setCodeDialogOpened(true)}
          />
        )}
      </div>

      <NewCodeDialog isOpened={isCodeDialogOpened} onClose={() => setCodeDialogOpened(false)} />
      <PartsApartDialog wanted={partsApartWanted} devices={exposedDevices} onClose={() => setPartsApartWanted(null)} />
    </Card>
  );
};
