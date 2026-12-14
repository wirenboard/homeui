import { observer } from 'mobx-react-lite';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Confirm, useConfirm } from '@/components/confirm';
import { SearchBar } from '@/components/search-bar';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import {
  checkConfig, ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, BackendVersionError,
  configuratorStore, MAX_PARTS, MAX_PARTS_TOTAL, MAX_SAME_TYPE, unnamedRows,
  type Device,
} from '@/stores/device-configurator';
import { downloadFile } from '@/utils/download';
import { usePreventLeavePage } from '@/utils/prevent-page-leave';
import { AddDialog } from './components/add-dialog';
import { AddMenu } from './components/add-menu';
import { ConfigFileMenu } from './components/config-file-menu';
import { DeviceList } from './components/device-list';
import { DevicePanel } from './components/device-panel';
import { DevicesDialog } from './components/devices-dialog';
import { DiscardButton } from './components/discard-button';
import { NewDevicesAlert } from './components/new-devices-alert';
import { Overview } from './components/overview';
import { deviceLink } from './device-link';
import type { ImportFile, IncompleteChannel, PageStatus } from './types';
import { useDeviceLink } from './use-device-link';
import { incompleteChannels, liveControls, refusedText, roleLabel, UNESCAPED } from './utils';
import './styles.css';

const ConfiguratorPage = observer(() => {
  const { t, i18n } = useTranslation();
  const { setIsDirty } = usePreventLeavePage(undefined, (pathname) => pathname.startsWith(deviceLink()));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [status, setStatus] = useState<PageStatus | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [isAddOpened, setIsAddOpened] = useState(false);
  const [addTarget, setAddTarget] = useState<Device | null>(null);
  const [isAddEmpty, setIsAddEmpty] = useState(false);
  const [isDevicesOpened, setIsDevicesOpened] = useState(false);
  const [pendingImport, setPendingImport] = useState<ImportFile | null>(null);
  const [incomplete, setIncomplete] = useState<IncompleteChannel[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const buttonSize = isMobile ? 'small' : 'default';
  const [isPanelShown, setIsPanelShown] = useState(false);
  const [query, setQuery] = useState('');
  const [confirmOverwrite, isOverwriteOpened, handleOverwrite, handleOverwriteClose] = useConfirm<any>();
  const { isDirty, isSaving, isLoading, backendState, isOverview, isConfigLoadFailed } = configuratorStore;
  const selected = isOverview ? undefined : configuratorStore.selected;
  const hasDevices = !!configuratorStore.devices.length;
  const hasNameConflicts = !!configuratorStore.nameConflicts.size;
  const hasNameless = !!configuratorStore.nameless.size;
  const hasUnnamedParts = !!unnamedRows(configuratorStore.devices).size;
  const { isOverTotal, overDevices, crowdedTypes } = configuratorStore.partLimits;
  const isOverLimit = isOverTotal || !!overDevices.size || !!crowdedTypes.size;
  const isPanelMode = isMobile && isPanelShown && !!selected;
  const openLink = useDeviceLink(() => setStatus({ variant: 'warn', text: t('configurator.labels.link-missing') }));
  // Admin only, as the /device-configurator/ location of nginx.
  const isAdmin = authStore.hasRights(UserRole.Admin);

  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    configuratorStore.load().then(openLink).catch((error) => {
      if (error instanceof ConfigParseError) {
        setLoadError(t('configurator.errors.parse', { ...UNESCAPED, path: error.path }));
      } else if (error instanceof BackendVersionError) {
        setLoadError(t('configurator.errors.backend-version', { ...UNESCAPED, expected: error.expected }));
      } else if (error instanceof ConfigVersionError) {
        const { path, version, expected } = error;
        setLoadError(t('configurator.errors.version', { ...UNESCAPED, path, version, expected }));
      } else if (error instanceof ConfigInvalidError) {
        setLoadError(t('configurator.errors.invalid', { ...UNESCAPED, path: error.path, error: error.reason }));
      } else {
        setLoadError(t('configurator.errors.load', { ...UNESCAPED, error: error.message }));
      }
    });
  }, [isAdmin]);

  useEffect(() => {
    setIsDirty(isDirty);
  }, [isDirty]);

  useEffect(() => {
    if (isPanelMode) {
      layoutRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [isPanelMode]);

  useEffect(() => {
    statusRef.current?.scrollIntoView({ block: 'nearest' });
  }, [status]);

  useEffect(() => {
    if (addedId && selected?.id !== addedId) {
      setAddedId(null);
    }
  }, [selected?.id]);

  const emptied = incomplete.find(({ device }) => configuratorStore.emptied.has(device.id))?.device;
  const incompleteTarget = emptied ?? incomplete[0]?.device;

  const openAdd = (target: Device | null = null, isEmpty = false) => {
    setAddTarget(target);
    setIsAddEmpty(isEmpty);
    setIsAddOpened(true);
  };

  const openDevices = () => {
    configuratorStore.loadSerialDevices();
    setIsDevicesOpened(true);
  };

  const save = async (withIncomplete = false) => {
    const found = incompleteChannels(configuratorStore.devices);
    setIncomplete(withIncomplete ? [] : found);
    if (found.length && !withIncomplete) {
      return;
    }
    setStatus(null);
    try {
      const built = await configuratorStore.save(liveControls, async () => !!(await confirmOverwrite()));
      if (built?.refused.length) {
        setStatus({ variant: 'warn', text: refusedText(built.refused, i18n.language) });
      }
    } catch (error) {
      setStatus({
        variant: 'danger',
        text: error instanceof BackendVersionError
          ? t('configurator.errors.backend-version', { ...UNESCAPED, expected: error.expected })
          : t('configurator.errors.save', { ...UNESCAPED, error: error.message }),
      });
    }
  };

  const showImportError = (name: string, error: Error) => {
    let reason = error.message;
    if (error instanceof ConfigFormatError) {
      reason = t('configurator.errors.import-format');
    } else if (error instanceof ConfigVersionError) {
      const { version, expected } = error;
      reason = t('configurator.errors.import-version', { ...UNESCAPED, version, expected });
    }
    setStatus({ variant: 'danger', text: t('configurator.errors.import', { ...UNESCAPED, name, error: reason }) });
  };

  const applyImport = ({ name, text }: ImportFile) => {
    try {
      const count = configuratorStore.importConfig(text);
      setStatus({ variant: 'success', text: t('configurator.labels.imported', { count }) });
    } catch (error) {
      showImportError(name, error);
    }
  };

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const importFile = { name: file.name, text: await file.text() };
    try {
      await checkConfig(importFile.text);
    } catch (error) {
      showImportError(importFile.name, error);
      return;
    }
    if (hasDevices) {
      setPendingImport(importFile);
    } else {
      applyImport(importFile);
    }
  };

  const exportConfig = () => {
    const json = configuratorStore.toJson(configuratorStore.build(liveControls).config);
    downloadFile('devices.json', new Blob([json], { type: 'application/json' }));
  };

  const saveButton = (
    <Button
      size={buttonSize}
      label={t('common.buttons.save')}
      disabled={!isDirty || backendState !== 'available' || hasNameConflicts || hasNameless || hasUnnamedParts
        || isOverLimit
        || isConfigLoadFailed}
      title={(hasNameConflicts && t('configurator.labels.names-duplicate'))
        || (hasNameless && t('configurator.labels.names-missing'))
        || (hasUnnamedParts && t('configurator.labels.part-names-missing'))
        || (isOverTotal && t('configurator.labels.too-many-parts-total', { max: MAX_PARTS_TOTAL }))
        || (!!overDevices.size && t('configurator.labels.too-many-parts', { max: MAX_PARTS }))
        || (isOverLimit && t('configurator.labels.too-many-same-type', { max: MAX_SAME_TYPE }))
        || undefined}
      isLoading={isSaving}
      onClick={() => save()}
    />
  );

  const searchBar = (
    <SearchBar
      value={query}
      placeholder={t('configurator.labels.search')}
      ariaLabel={t('configurator.labels.search')}
      onChange={setQuery}
    />
  );

  return (
    <PageLayout
      title={t('configurator.title')}
      titleArea={isMobile && !isPanelMode ? searchBar : undefined}
      hasRights={isAdmin}
      isLoading={isLoading}
      errors={loadError ? [{ variant: 'danger', text: loadError, onClose: () => setLoadError(null) }] : []}
      actions={isPanelMode ? (
        <>
          <Button
            size={buttonSize}
            variant="secondary"
            label={t('configurator.buttons.to-list')}
            onClick={() => setIsPanelShown(false)}
          />
          {saveButton}
        </>
      ) : (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            hidden
            onChange={selectFile}
          />
          {!isMobile && searchBar}
          <ConfigFileMenu
            size={buttonSize}
            exportTitle={hasNameConflicts ? t('configurator.labels.names-duplicate') : undefined}
            isExportDisabled={!hasDevices || hasNameConflicts}
            isClearDisabled={!hasDevices}
            onImport={() => fileInputRef.current?.click()}
            onExport={exportConfig}
            onClear={configuratorStore.clearAll}
          />
          <AddMenu size={buttonSize} onAddEmpty={() => openAdd(null, true)} onAddFromController={openDevices} />
          {isDirty && <DiscardButton size={buttonSize} onDiscard={configuratorStore.revert} />}
          {saveButton}
        </>
      )}
      stickyHeader
    >
      {!isPanelMode && backendState === 'unavailable' && (
        <Alert variant="info" className="configurator-alert">
          {t('configurator.labels.save-unavailable')}
        </Alert>
      )}
      {status && (
        <div ref={statusRef}>
          <Alert variant={status.variant} className="configurator-alert" onClose={() => setStatus(null)}>
            {status.text}
          </Alert>
        </div>
      )}

      {!isPanelMode && <NewDevicesAlert />}

      <div ref={layoutRef} className="configurator-layout">
        {!isPanelMode && (
          <DeviceList
            query={query}
            onOverview={isMobile ? undefined : configuratorStore.showOverview}
            onSelect={() => setIsPanelShown(true)}
          />
        )}

        {(!isMobile || isPanelMode || !hasDevices) && (
          <div className="configurator-editor">
            {selected ? (
              <DevicePanel
                key={selected.id}
                item={selected}
                isJustAdded={selected.id === addedId}
                onAddRows={() => openAdd(selected)}
              />
            ) : hasDevices ? (
              <Overview
                query={query}
                onSelect={(id) => {
                  configuratorStore.select({ id });
                  setIsPanelShown(true);
                }}
              />
            ) : (
              <Card heading={t('configurator.labels.first-title')}>
                <p>{t('configurator.labels.first-text')}</p>
              </Card>
            )}
          </div>
        )}
      </div>

      {isAddOpened && (
        <AddDialog
          target={addTarget}
          isEmpty={isAddEmpty}
          isOpened
          onAdded={(device) => {
            setIsPanelShown(true);
            setAddedId(device.id);
          }}
          onClose={() => setIsAddOpened(false)}
        />
      )}

      {isDevicesOpened && (
        <DevicesDialog
          isOpened
          onAdded={() => setIsPanelShown(true)}
          onClose={() => setIsDevicesOpened(false)}
          onCompose={() => {
            setIsDevicesOpened(false);
            openAdd();
          }}
        />
      )}

      <Confirm
        isOpened={!!incomplete.length}
        heading={t('configurator.labels.incomplete-title')}
        acceptLabel={t('configurator.buttons.save-without')}
        cancelLabel={t('configurator.buttons.open-incomplete', { ...UNESCAPED, name: incompleteTarget?.name })}
        isDisabled={!!emptied}
        closeCallback={() => {
          configuratorStore.select({ id: incompleteTarget.id });
          setIsPanelShown(true);
          setIncomplete([]);
        }}
        confirmCallback={() => save(true)}
      >
        {emptied && <p>{t('configurator.labels.incomplete-emptied', { ...UNESCAPED, name: emptied.name })}</p>}
        <p>{t('configurator.labels.incomplete-prompt')}</p>
        <ul className="configurator-incomplete">
          {incomplete.map(({ device, name, role }) => (
            <li key={`${device.id}-${name}-${role}`}>
              {t('configurator.labels.incomplete-item', { ...UNESCAPED, name, role: roleLabel(role) })}
            </li>
          ))}
        </ul>
      </Confirm>

      <Confirm
        isOpened={!!pendingImport}
        heading={t('configurator.labels.import-title')}
        acceptLabel={t('configurator.buttons.import')}
        closeCallback={() => setPendingImport(null)}
        confirmCallback={() => {
          applyImport(pendingImport);
          setPendingImport(null);
        }}
      >
        {t('configurator.labels.import-prompt')}
      </Confirm>

      <Confirm
        isOpened={isOverwriteOpened}
        heading={t('configurator.labels.conflict-title')}
        variant="danger"
        acceptLabel={t('configurator.buttons.overwrite')}
        closeCallback={() => handleOverwriteClose(null)}
        confirmCallback={() => handleOverwrite(true)}
      >
        {t('configurator.labels.conflict-prompt')}
      </Confirm>
    </PageLayout>
  );
});

export default ConfiguratorPage;
