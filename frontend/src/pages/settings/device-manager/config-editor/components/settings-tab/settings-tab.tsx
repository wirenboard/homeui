import SettingsIcon from '@/assets/icons/settings.svg';
import WarnIcon from '@/assets/icons/warn.svg';
import { Icon } from '@/components/icon';
import { JsonSchemaEditor } from '@/components/json-schema-editor';
import type { SettingsTabContentProps, SettingsTabProps } from './types';
import './styles.css';

export const SettingsTab = ({ tab }: SettingsTabProps) => (
  <div className="settingsTab">
    <Icon icon={SettingsIcon} className="settingsTab-icon" />
    <span className="settingsTab-name">{tab.name}</span>
    {tab.hasInvalidConfig && <Icon icon={WarnIcon} className="settingsTab-icon" />}
  </div>
);

export const SettingsTabContent = ({ tab }: SettingsTabContentProps) => (
  <JsonSchemaEditor store={tab.schemaStore} translator={tab.schemaTranslator}/>
);
