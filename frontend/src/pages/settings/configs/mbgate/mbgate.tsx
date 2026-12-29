import { Button, Confirm, Icon, MIN_TABLET_WIDTH, Tabs, TabContent } from '@wirenboard/ui-kit';
import { SettingsIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { documentation } from '@/common/links';
import {
  CustomEditorBuilderContext,
  type FormStore,
  MakeFormFields,
  type OneOfStore,
  ShowParamCaptionContext,
  type StringStore,
} from '@/components/json-editor/forms';
import { PageLayout } from '@/layouts/page';
import { MbGateStore } from '@/pages/settings/configs/mbgate/stores/page-store';
import { type RegisterTypeSelection } from '@/pages/settings/configs/mbgate/stores/types';
import { authStore, UserRole } from '@/stores/auth';
import { configsStore } from '@/stores/configs';
import { devicesStore } from '@/stores/devices';
import { useAsyncAction } from '@/utils/async-action';
import { usePreventLeavePage } from '@/utils/prevent-page-leave';
import { useStore } from '@/utils/use-store';
import { PortContent } from './components/port-content';
import { PortDrawer } from './components/port-drawer';
import { PortTabLabel } from './components/port-tab-label';
import { RegistersForm } from './components/registers-form';
import { SelectControls } from './components/select-controls';
import './styles.css';

const MAIN_PORT_TAB = 'main';
const SETTINGS_TAB = 'settings';

const additionalPortTab = (index: number) => `port-${index}`;

const MbGatePage = observer(() => {
  const { t, i18n } = useTranslation();
  const { setIsDirty } = usePreventLeavePage();
  const store = useStore(() => new MbGateStore(configsStore, devicesStore));
  const [isSelectOpen, setIsSelectOpen] = useState(false);
  const [configuredControls, setConfiguredControls] = useState<string[]>([]);
  const [registerType, setRegisterType] = useState<RegisterTypeSelection>('auto');
  const [activeTab, setActiveTab] = useState<string>(MAIN_PORT_TAB);
  const [targetRegisters, setTargetRegisters] = useState(null);
  const [newPort, setNewPort] = useState<FormStore | null>(null);
  const [portToDelete, setPortToDelete] = useState<number | null>(null);
  const hasSideTabs = useMediaQuery({ minWidth: MIN_TABLET_WIDTH });

  useEffect(() => {
    setIsDirty(store.isDirty);
  }, [store.isDirty]);

  const handleOpenSelect = useCallback((type: RegisterTypeSelection, registersStore) => {
    setRegisterType(type);
    setTargetRegisters(registersStore);
    setConfiguredControls(store.getConfiguredControls(registersStore));
    setIsSelectOpen(true);
  }, [store]);

  const handleConfirmSelect = useCallback(
    (selectedControls: string[]) => {
      store.addControls(selectedControls, registerType, targetRegisters);
      setIsSelectOpen(false);
    },
    [store, registerType, targetRegisters],
  );

  const handleCloseSelect = useCallback(() => {
    setIsSelectOpen(false);
  }, []);

  const buildRegistersForm = (param, paramName: string) => {
    if (paramName === 'registers') {
      return (
        <RegistersForm
          store={param}
          checkAllConfigured={() => store.checkAllControlsConfigured(param)}
          onAdd={(type) => handleOpenSelect(type, param)}
        />
      );
    }
    return null;
  };

  const [save, isSaving] = useAsyncAction(async () => {
    await store.save();
  });

  const [loadData, isLoading] = useAsyncAction(async () => store.loadData());

  useEffect(() => {
    loadData();
  }, []);

  const params = store.paramsStore.params;

  const getAdditionalPortName = (index: number) =>
    store.additionalPorts[index]?.params.name?.value || t('mbgate.labels.additional-port', { number: index + 1 });

  const portToDeleteName = portToDelete !== null ? getAdditionalPortName(portToDelete) : '';

  // Port numbering follows store.portConflicts: 0 is the main port, i + 1 is additional port i
  const getPortName = (portNumber: number) =>
    portNumber === 0 ? t('mbgate.labels.main-port') : getAdditionalPortName(portNumber - 1);

  const getConflictError = (conflicts: number[] = []) => conflicts.length
    ? t('mbgate.errors.port-conflict', { ports: conflicts.map((number) => `«${getPortName(number)}»`).join(', ') })
    : '';

  const newPortConflictError = newPort ? getConflictError(store.getPortConflicts(newPort)) : '';

  const renderPortTab = (id: string, portNumber: number) => ({
    id,
    label: (
      <PortTabLabel
        name={getPortName(portNumber)}
        binding={store.portBindings[portNumber]}
        hasConflict={!!store.portConflicts[portNumber]?.length}
      />
    ),
  });

  const tabs = params
    ? [
      renderPortTab(MAIN_PORT_TAB, 0),
      ...store.additionalPorts.map((_port, index) => renderPortTab(additionalPortTab(index), index + 1)),
      {
        id: SETTINGS_TAB,
        label: (
          <div className="mbgate-settingsTab">
            <Icon icon={SettingsIcon} className="mbgate-settingsTabIcon" />
            <span>{t('mbgate.labels.settings')}</span>
          </div>
        ),
      },
    ]
    : [];

  const actions = (
    <>
      {store.supportsAdditionalPorts && (
        <Button
          label={t('mbgate.buttons.add-port')}
          variant="secondary"
          aria-haspopup="dialog"
          onClick={() => setNewPort(store.createPort())}
        />
      )}
      <Button
        label={t('mbgate.buttons.save')}
        disabled={!store.allowSave && !isSaving}
        isLoading={isSaving}
        onClick={() => save()}
      />
    </>
  );

  return (
    <>
      <PageLayout
        title={t('mbgate.title')}
        infoLink={documentation[i18n.language]?.mbgate}
        hasRights={authStore.hasRights(UserRole.Admin)}
        isLoading={isLoading}
        errors={store.error ? [{ variant: 'danger', text: store.error }] : []}
        actions={actions}
      >
        {params && (
          <div className={classNames('mbgate', { 'mbgate-withSideTabs': hasSideTabs })}>
            <Tabs
              className="mbgate-tabs"
              activeTab={activeTab}
              items={tabs}
              orientation={hasSideTabs ? 'vertical' : 'horizontal'}
              onTabChange={setActiveTab}
            />
            <div className="mbgate-tabContent">
              <ShowParamCaptionContext.Provider value={true}>
                <CustomEditorBuilderContext.Provider value={buildRegistersForm}>
                  <TabContent activeTab={activeTab} tabId={MAIN_PORT_TAB}>
                    <PortContent params={params} conflictError={getConflictError(store.portConflicts[0])} />
                  </TabContent>
                  {store.additionalPorts.map((port, index) => (
                    <TabContent key={index} activeTab={activeTab} tabId={additionalPortTab(index)}>
                      <PortContent
                        params={port.params}
                        conflictError={getConflictError(store.portConflicts[index + 1])}
                        onDelete={() => setPortToDelete(index)}
                      />
                    </TabContent>
                  ))}
                  <TabContent activeTab={activeTab} tabId={SETTINGS_TAB}>
                    <div className="mbgate-card form-content">
                      {MakeFormFields([['debug', params.debug], ['mqtt', params.mqtt]])}
                    </div>
                  </TabContent>
                </CustomEditorBuilderContext.Provider>
              </ShowParamCaptionContext.Provider>
            </div>
          </div>
        )}
      </PageLayout>
      {newPort && (
        <PortDrawer
          heading={t('mbgate.labels.new-port')}
          modbus={newPort.params.modbus as OneOfStore}
          name={newPort.params.name as StringStore}
          conflictError={newPortConflictError}
          footerActions={(
            <>
              <Button label={t('modal.labels.cancel')} variant="secondary" onClick={() => setNewPort(null)} />
              <Button
                label={t('mbgate.buttons.add-port')}
                disabled={newPort.hasErrors || !!newPortConflictError}
                onClick={() => {
                  setActiveTab(additionalPortTab(store.addPort(newPort.value)));
                  setNewPort(null);
                }}
              />
            </>
          )}
          isDirty={newPort.isDirty}
          onClose={() => setNewPort(null)}
        />
      )}
      <Confirm
        isOpened={portToDelete !== null}
        heading={t('mbgate.labels.delete-port')}
        variant="danger"
        acceptLabel={t('mbgate.buttons.delete-port')}
        closeCallback={() => setPortToDelete(null)}
        confirmCallback={() => {
          store.removePort(portToDelete);
          setPortToDelete(null);
          setActiveTab(MAIN_PORT_TAB);
        }}
      >
        {t('mbgate.labels.delete-port-confirm', { name: portToDeleteName })}
      </Confirm>
      <SelectControls
        isOpen={isSelectOpen}
        configuredControls={configuredControls}
        devicesStore={devicesStore}
        registerType={registerType}
        onConfirm={handleConfirmSelect}
        onClose={handleCloseSelect}
      />
    </>
  );
});

export default MbGatePage;
