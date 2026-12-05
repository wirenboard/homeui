import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { configuratorStore } from '@/stores/device-configurator';
import { type MatterBridgePart, matterBridgeStore } from '@/stores/matter-bridge';
import { uiStore } from '@/stores/ui';
import { AboutCard } from './components/about';
import { DevicesCard } from './components/devices';
import { FabricsCard, PairingWindow } from './components/fabrics';
import { SettingsCard } from './components/settings';
import { useSecondTicks } from './hooks';
import { MATTER_BRIDGE_MODULE_ID } from './module-id';
import { usePageProblems } from './use-page-problems';
import { configuratorSelection, DEVICE_METADATA_UNREAD, timeLeft } from './utils';
import './styles.css';

const MatterBridgePage = observer(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // buildMenu fills both at once: an empty menu means /ui/menu has not answered, not a missing module.
  const isMenuLoaded = uiStore.menuItems.length > 0;
  const isInstalled = uiStore.modules.includes(MATTER_BRIDGE_MODULE_ID);
  const isAdmin = authStore.hasRights(UserRole.Admin);
  const { status, isLoading, isUnreachable, isBridgeOffline } = matterBridgeStore;
  const errors = usePageProblems({ isMenuLoaded, isInstalled });
  // The state of a bridge that does not answer is stale, and a credential is not shown on that.
  const pairing = isUnreachable ? null : status?.pairing ?? null;
  useSecondTicks(Boolean(pairing));
  // Drawn anew every second while a window is open, and on every answer of the bridge.
  const controllerNow = Date.now() + matterBridgeStore.clockOffset;
  const isAskingBridge = matterBridgeStore.isChangingWindow || matterBridgeStore.isRenewingCode;

  useEffect(() => {
    if (!isInstalled || !isAdmin) {
      return undefined;
    }
    matterBridgeStore.startWatching();
    return () => matterBridgeStore.stopWatching();
  }, [isInstalled, isAdmin]);

  // The store of the configurator keeps the selection through its own load.
  const openInConfigurator = (part: MatterBridgePart) => {
    configuratorStore.select(configuratorSelection(part));
    navigate('/integrations/device-configurator');
  };

  return (
    <PageLayout
      title={t('matter-bridge.title')}
      hasRights={isAdmin}
      isLoading={!isMenuLoaded || (isInstalled && isLoading)}
      errors={errors}
    >
      {isInstalled && status && (
        <>
          <p className="matterBridge-subtitle">{t('matter-bridge.labels.subtitle')}</p>

          <FabricsCard
            fabrics={status.fabrics}
            parts={status.parts.list}
            fabricsSince={status.fabrics_since}
            now={controllerNow}
            checkingIndex={matterBridgeStore.checkingIndex}
            failedCheckIndex={matterBridgeStore.failedCheckIndex}
            isBridgeOffline={isBridgeOffline}
            onCheck={(fabric) => matterBridgeStore.checkLink(fabric.index)}
          >
            <PairingWindow
              pairing={pairing}
              isEmpty={status.fabrics.length === 0}
              exposedCount={status.parts.exposed}
              configuredCount={status.parts.configured}
              skippedCount={status.parts.skipped}
              left={pairing ? timeLeft(pairing.closes_at, controllerNow) : ''}
              isChanging={isAskingBridge}
              isOpening={matterBridgeStore.isOpeningWindow}
              hasFailed={matterBridgeStore.hasWindowFailed && !isUnreachable}
              hasExpired={matterBridgeStore.hasWindowExpired}
              isBridgeOffline={isBridgeOffline}
              onAdd={() => matterBridgeStore.openWindow()}
              onClose={() => matterBridgeStore.closeWindow()}
            />
          </FabricsCard>

          <DevicesCard
            parts={status.parts}
            fabrics={status.fabrics}
            // Until device-metadata.json is read the bridge has not gone over the config: an empty list says nothing.
            isUnread={Boolean(status.parts.config_error) || status.network_error?.code === DEVICE_METADATA_UNREAD}
            exportingDids={matterBridgeStore.exportingDids}
            failedExportDid={matterBridgeStore.failedExportDid}
            formingKeys={matterBridgeStore.formingKeys}
            failedFormKey={matterBridgeStore.failedFormKey}
            onExport={matterBridgeStore.setExport}
            // A form kept while the config is unread would be built unseen once it is mended: the bridge refuses it.
            onChooseForm={status.parts.config_error ? undefined : matterBridgeStore.setForm}
            onOpenInConfigurator={openInConfigurator}
          />

          <SettingsCard
            settings={status.settings}
            fixed={status.settings_fixed}
            isSaving={matterBridgeStore.isSavingSettings}
            hasSettingsFailed={matterBridgeStore.hasSettingsFailed}
            canChangeCode={!status.pairing}
            isBridgeOffline={isBridgeOffline}
            isCodeBusy={isAskingBridge}
            onChange={matterBridgeStore.setSettings}
          />

          <AboutCard
            about={status.bridge}
            version={status.version}
            isBusy={matterBridgeStore.isResetting || isAskingBridge || isUnreachable}
          />
        </>
      )}
    </PageLayout>
  );
});

export default MatterBridgePage;
