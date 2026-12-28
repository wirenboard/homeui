import { Icon } from '@wirenboard/ui-kit';
import { WarnIcon } from '@wirenboard/ui-kit/icons';
import { JsonSchemaEditor } from '@/components/json-schema-editor';
import type { SettingsTabContentProps, SettingsTabProps } from './types';
import './styles.css';

export const SettingsTab = ({ tab }: SettingsTabProps) => (
  <div className="settingsTab">
    <span className="settingsTab-name">{tab.name}</span>
    {tab.hasInvalidConfig && <Icon icon={WarnIcon} className="settingsTab-icon" />}
  </div>
);

export const SettingsTabContent = ({ tab }: SettingsTabContentProps) => (
  <JsonSchemaEditor store={tab.schemaStore} translator={tab.schemaTranslator}/>
);
