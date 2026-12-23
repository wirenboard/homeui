import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import SettingsIcon from '@/assets/icons/settings.svg';
import { Icon, IconSize } from '@/components/icon';
import { ScrollArea } from '@/components/scroll-area';
import { Tree, type TreeItem } from '@/components/tree';
import { DeviceTab, DeviceTabContent } from '@/pages/settings/device-manager';
import { type DeviceTabStore } from '@/stores/device-manager';
import type { PortTab as PortTabStore } from '../../stores/port-tab-store';
import type { SettingsTab as SettingsTabStore } from '../../stores/settings-tab-store';
import { TabType } from '../../stores/tabs-store';
import { PortTab, PortTabContent } from '../port-tab';
import { SettingsTab, SettingsTabContent } from '../settings-tab';
import { matchesSearchQuery } from './filter-tabs';
import { type PageTabsProps } from './types';
import './styles.css';

const buildTreeData = (tabs: PageTabsProps['tabs'], searchQuery: string): TreeItem[] =>
  tabs.reduce<TreeItem[]>((nodes, tab, index) => {
    if (tab.type === TabType.Device || !matchesSearchQuery(tab, searchQuery)) {
      return nodes;
    }
    if (tab.type === TabType.Settings) {
      nodes.push({
        id: String(index),
        icon: <Icon icon={SettingsIcon} size={IconSize.Small} className="settingsTab-icon" />,
        label: <SettingsTab tab={tab as SettingsTabStore} />,
      });
      return nodes;
    }
    const portTab = tab as PortTabStore;
    nodes.push({
      id: String(index),
      label: <PortTab tab={portTab} />,
      children: portTab.children
        .filter((child) => matchesSearchQuery(child, searchQuery))
        .map((child) => ({ id: String(tabs.indexOf(child)), label: <DeviceTab tab={child} /> })),
    });
    return nodes;
  }, []);

export const PageTabs = observer(
  ({
    tabs,
    selectedIndex,
    deviceTypeSelectOptions,
    mobileModeStore,
    searchQuery,
    onSelect,
    onDeleteTab,
    onDeletePortDevices,
    onCopyTab,
    onMoveTab,
    onMovePortDevices,
    onDeviceTypeChange,
    onSearchDisconnectedDevice,
    onUpdateFirmware,
    onUpdateBootloader,
    onUpdateComponents,
    onReadRegisters,
    isUserDefinedTypeFn,
    onDeleteTemplate,
    onUploadTemplate,
    templateOperationPending,
    templateHint,
    onClearTemplateHint,
    templateAffectedTypes,
  }: PageTabsProps) => {
    const { t } = useTranslation();

    const treeData = buildTreeData(tabs, searchQuery);
    const hasMatchingPortsOrDevices = treeData.some(({ id }) => tabs[Number(id)].type !== TabType.Settings);
    const collapsedPortIds = new Set(
      tabs
        .map((tab, index) => ({ tab, index }))
        .filter(({ tab }) => tab.type === TabType.Port && (tab as PortTabStore).collapseButtonState.collapsed)
        .map(({ index }) => String(index)),
    );
    const selectedTab = tabs[selectedIndex];
    const deviceTab = selectedTab as DeviceTabStore;
    const templateMessagesApply = selectedTab?.type === TabType.Device
      && templateAffectedTypes?.has(deviceTab.deviceType);

    return (
      <div className="deviceManagerPageTabs-container">
        {!(mobileModeStore.inMobileMode && !mobileModeStore.tabsPanelIsActive) && (
          <div className="deviceManagerPageTabs-listWrapper">
            {searchQuery && !hasMatchingPortsOrDevices && (
              <div className="deviceManagerPageTabs-empty">{t('common.labels.empty-search')}</div>
            )}
            <ScrollArea
              className={classNames('deviceManagerPageTabs-list', {
                'deviceManagerPageTabs-listMobile': mobileModeStore.inMobileMode,
              })}
            >
              <Tree
                data={treeData}
                ariaLabel={t('device-manager.labels.title')}
                activeId={String(selectedIndex)}
                collapsedIds={collapsedPortIds}
                onItemClick={(item) => onSelect(Number(item.id))}
                onCollapseChange={(item, collapsed) => (
                  (tabs[Number(item.id)] as PortTabStore).collapseButtonState.setCollapsed(collapsed)
                )}
              />
            </ScrollArea>
          </div>
        )}

        {!(mobileModeStore.inMobileMode && mobileModeStore.tabsPanelIsActive) && selectedTab && (
          <section
            key={selectedIndex}
            aria-label={selectedTab.name}
            className={classNames('deviceManagerPageTabs-tab', {
              'deviceManagerPageTabs-tabMobile': mobileModeStore.inMobileMode,
            })}
          >
            {selectedTab.type === TabType.Port && (
              <PortTabContent
                tab={selectedTab}
                onDeleteTab={onDeleteTab}
                onDeletePortDevices={onDeletePortDevices}
                onMovePortDevices={onMovePortDevices}
              />
            )}
            {selectedTab.type === TabType.Device && (
              <DeviceTabContent
                tab={deviceTab}
                deviceTypeSelectOptions={deviceTypeSelectOptions}
                isUserDefinedType={isUserDefinedTypeFn?.(deviceTab.deviceType)}
                templateOperationPending={templateOperationPending}
                templateHint={templateMessagesApply ? templateHint : ''}
                onClearTemplateHint={onClearTemplateHint}
                onDeleteTab={onDeleteTab}
                onCopyTab={onCopyTab}
                onMoveTab={onMoveTab}
                onDeviceTypeChange={onDeviceTypeChange}
                onSetUniqueMqttTopic={() => deviceTab.setUniqueMqttTopic()}
                onSearchDisconnectedDevice={onSearchDisconnectedDevice}
                onUpdateFirmware={onUpdateFirmware}
                onUpdateBootloader={onUpdateBootloader}
                onUpdateComponents={onUpdateComponents}
                onReadRegisters={onReadRegisters}
                onDeleteTemplate={() => onDeleteTemplate?.(deviceTab.deviceType)}
                onUploadTemplate={onUploadTemplate}
              />
            )}
            {selectedTab.type === TabType.Settings && (
              <SettingsTabContent tab={selectedTab as SettingsTabStore} />
            )}
          </section>
        )}
      </div>
    );
  },
);
