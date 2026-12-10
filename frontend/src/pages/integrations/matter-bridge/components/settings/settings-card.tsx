import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card';
import { Switch } from '@/components/switch';
import type { MatterBridgeSettings } from '@/stores/matter-bridge';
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

export const SettingsCard = ({
  settings, saving = {}, hasSettingsFailed, onChange, locked = {},
}: SettingsCardProps) => {
  const { t } = useTranslation();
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
    </Card>
  );
};
