import { useTranslation } from 'react-i18next';
import { Dropdown } from '@/components/dropdown';
import type { MatterBridgeDeviceStructure } from '@/stores/matter-bridge';
import type { DeviceStructureChoiceProps } from './types';

const STRUCTURES: MatterBridgeDeviceStructure[] = [
  'part_as_flat_device', 'part_as_nested_device', 'parts_as_composed_device',
];

/**
 * TODO: not on the page until the structures are proven in the apps; the bridge still takes the structure from
 * its settings.json, changed by hand. To offer it again, render it in SettingsCard where its TODO stands.
 */
export const DeviceStructureChoice = ({ structure, lock, isHeld, onChange }: DeviceStructureChoiceProps) => {
  const { t } = useTranslation();

  return (
    <div className="matterBridge-setting matterBridge-settingChoice">
      <div className="matterBridge-settingText">
        <span className="matterBridge-settingLabel">{t('matter-bridge.labels.device-structure')}</span>
        <p className="matterBridge-settingHint">
          {structure && `${t(`matter-bridge.labels.device-structure-${structure}-hint`)} `}
          {t('matter-bridge.labels.device-structure-hint')}
          {lock && ` ${t(`matter-bridge.labels.setting-locked-${lock}`)}`}
        </p>
      </div>
      <Dropdown
        className="matterBridge-settingDropdown"
        ariaLabel={t('matter-bridge.labels.device-structure')}
        options={STRUCTURES.map((known) => ({
          value: known, label: t(`matter-bridge.labels.device-structure-${known}`),
        }))}
        value={structure}
        isDisabled={isHeld}
        onChange={(option) => {
          const chosen = !Array.isArray(option) && STRUCTURES.find((known) => known === option.value);
          if (chosen && chosen !== structure) {
            onChange(chosen);
          }
        }}
      />
    </div>
  );
};
