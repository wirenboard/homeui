import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Switch } from '@/components/switch';
import type { MatterBridgeSettings } from '@/stores/matter-bridge';
import { NewCodeDialog } from './new-code-dialog';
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
  settings, saving = {}, hasSettingsFailed, onChange, locked = {}, canChangeCode, isBridgeOffline, isCodeBusy,
}: SettingsCardProps) => {
  const { t } = useTranslation();
  const [isCodeDialogOpened, setCodeDialogOpened] = useState(false);
  // A switch moves at the click, as a switch should; only the one on its way waits for the bridge.
  const shown = { ...settings, ...saving };
  const isHeld = (name: keyof MatterBridgeSettings) => Object.hasOwn(saving, name) || Boolean(locked[name]);
  // Said after the hint of a setting the bridge would not change now: why.
  const lockOf = (name: keyof MatterBridgeSettings) => (
    locked[name] && ` ${t(`matter-bridge.labels.setting-locked-${locked[name]}`)}`
  );

  return (
    <Card className="matterBridge-card" heading={t('matter-bridge.labels.settings')}>
      <SettingSwitch
        label={t('matter-bridge.labels.export-new-devices')}
        hint={<>{t('matter-bridge.labels.export-new-devices-hint')}{lockOf('export_new_devices')}</>}
        value={shown.export_new_devices}
        isDisabled={isHeld('export_new_devices')}
        onChange={(value) => onChange({ export_new_devices: value })}
      />
      <SettingSwitch
        label={t('matter-bridge.labels.name-in-model')}
        hint={<>{t('matter-bridge.labels.name-in-model-hint')}{lockOf('name_in_model')}</>}
        value={shown.name_in_model}
        isDisabled={isHeld('name_in_model')}
        onChange={(value) => onChange({ name_in_model: value })}
      />
      {/*
        TODO: the choice of the structure goes back here once the structures are proven in the apps:
        <DeviceStructureChoice structure={shown.matter_device_structure} lock={locked.matter_device_structure} isHeld={isHeld('matter_device_structure')}
          onChange={(structure) => onChange({ matter_device_structure: structure })} />
      */}
      <SettingSwitch
        label={t('matter-bridge.labels.detailed-journal')}
        hint={<>{t('matter-bridge.labels.detailed-journal-hint')}{lockOf('detailed_journal')}</>}
        value={shown.detailed_journal}
        isDisabled={isHeld('detailed_journal')}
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
    </Card>
  );
};
