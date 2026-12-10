import { useTranslation } from 'react-i18next';
import { Dropdown } from '@/components/dropdown';
import type { MatterBridgeExportForm } from '@/stores/matter-bridge';
import type { ExportFormChoiceProps } from './types';

const FORMS: MatterBridgeExportForm[] = ['parts_flat', 'parts_nested', 'devices_compound'];

/**
 * TODO: not on the page until the forms are proven in the apps; the bridge still takes the form from
 * its settings.json, changed by hand. To offer it again, render it in SettingsCard where its TODO stands.
 */
export const ExportFormChoice = ({ form, lock, isHeld, onChange }: ExportFormChoiceProps) => {
  const { t } = useTranslation();

  return (
    <div className="matterBridge-setting matterBridge-settingChoice">
      <div className="matterBridge-settingText">
        <span className="matterBridge-settingLabel">{t('matter-bridge.labels.export-form')}</span>
        <p className="matterBridge-settingHint">
          {form && `${t(`matter-bridge.labels.export-form-${form}-hint`)} `}
          {t('matter-bridge.labels.export-form-hint')}
          {lock && ` ${t(`matter-bridge.labels.setting-locked-${lock}`)}`}
        </p>
      </div>
      <Dropdown
        className="matterBridge-settingDropdown"
        ariaLabel={t('matter-bridge.labels.export-form')}
        options={FORMS.map((known) => ({ value: known, label: t(`matter-bridge.labels.export-form-${known}`) }))}
        value={form}
        isDisabled={isHeld}
        onChange={(option) => {
          const chosen = !Array.isArray(option) && FORMS.find((known) => known === option.value);
          if (chosen && chosen !== form) {
            onChange(chosen);
          }
        }}
      />
    </div>
  );
};
