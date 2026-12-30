import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { type MatterBridgeAction, MatterBridgeNetworkErrorCode, matterBridgeStore } from '@/stores/matter-bridge';
import { uiStore } from '@/stores/ui';
import { AboutCard } from './components/about';
import { DevicesCard } from './components/devices';
import { FabricsCard, PairingWindow } from './components/fabrics';
import { SettingsCard } from './components/settings';
import { MATTER_BRIDGE_MODULE_ID } from './module-id';
import { usePageProblems } from './use-page-problems';
import { openerName, refusalText } from './utils';

// Off the network, yet the list of devices is known: the configurator has saved none, or none in it is switched on.
const CODES_WITH_DEVICE_LIST_KNOWN = new Set<string>([
  MatterBridgeNetworkErrorCode.NotConfigured,
  MatterBridgeNetworkErrorCode.NothingToExpose,
]);

const MatterBridgePage = observer(() => {
  const { t } = useTranslation();
  // Wait for /ui/menu before saying the bridge is not installed: buildMenu fills the menu and the modules at once.
  const isMenuLoaded = uiStore.menuItems.length > 0;
  const isInstalled = uiStore.modules.includes(MATTER_BRIDGE_MODULE_ID);
  const isAdmin = authStore.hasRights(UserRole.Admin);
  const { status, isLoading, isUnreachable, isBridgeOffline } = matterBridgeStore;
  const isBridgeStarting = status?.network_error?.code === MatterBridgeNetworkErrorCode.Starting;
  // Until its first node the fabrics and parts are not known, not empty, whatever code keeps it off the network.
  const areFabricsKnown = status?.fabrics !== null;
  const errors = usePageProblems({ isMenuLoaded, isInstalled });
  // Hide the pairing code while the bridge does not answer: the state is old, and the code is a secret.
  const pairing = isUnreachable ? null : status?.pairing ?? null;
  const controllerNow = Date.now() + matterBridgeStore.clockOffset;
  const isAskingBridge = matterBridgeStore.isChangingWindow || matterBridgeStore.isRenewingCode;
  const { refused } = matterBridgeStore;
  const refusalOf = (action: Exclude<MatterBridgeAction, 'check'>) => (
    refused[action] ? refusalText(action, refused[action], status, t) : null
  );
  const checkRefusals = Object.fromEntries(Object.entries(refused.check ?? {})
    .map(([index, refusal]) => [index, refusalText('check', refusal, status, t)]));
  const windowRefusal = isUnreachable ? null : refusalOf('pair') ?? refusalOf('close');

  useEffect(() => {
    if (!isInstalled || !isAdmin) {
      return undefined;
    }
    matterBridgeStore.startWatching();
    return () => matterBridgeStore.stopWatching();
  }, [isInstalled, isAdmin]);

  return (
    <PageLayout
      title={t('matter-bridge.title')}
      hasRights={isAdmin}
      isLoading={!isMenuLoaded || (isInstalled && isLoading)}
      errors={errors}
    >
      {isInstalled && status && !isBridgeStarting && (
        <>
          {areFabricsKnown && (
            <>
              <FabricsCard
                fabrics={status.fabrics}
                parts={status.parts.list}
                fabricsSince={status.fabrics_since}
                now={controllerNow}
                checking={matterBridgeStore.checking}
                checkRefusals={checkRefusals}
                isBridgeOffline={isBridgeOffline}
                onCheck={(fabric) => matterBridgeStore.checkLink(fabric.index)}
              >
                <PairingWindow
                  pairing={pairing}
                  hasNoFabrics={status.fabrics.length === 0}
                  exposedCount={status.parts.exposed}
                  configuredCount={status.parts.configured}
                  skippedCount={status.parts.skipped}
                  clockOffset={matterBridgeStore.clockOffset}
                  openerName={openerName(pairing, status.fabrics, t)}
                  isAskingBridge={isAskingBridge}
                  isOpening={matterBridgeStore.isOpeningWindow}
                  refusal={windowRefusal}
                  hasExpired={matterBridgeStore.hasWindowExpired}
                  isBridgeOffline={isBridgeOffline}
                  hasMatterTypeChoice={status.parts.list.some((part) => part.exposed && part.has_matter_type_choice)}
                  onAdd={() => matterBridgeStore.openWindow()}
                  onClose={() => matterBridgeStore.closeWindow()}
                />
              </FabricsCard>

              <DevicesCard
                parts={status.parts}
                fabrics={status.fabrics}
                isUnread={Boolean(status.parts.config_error)
                  || Boolean(status.network_error && !CODES_WITH_DEVICE_LIST_KNOWN.has(status.network_error.code))}
                structure={status.settings.matter_device_structure}
                matterTypes={{
                  choices: status.matter_type_choices,
                  locked: status.matter_type_locked,
                  changingOf: matterBridgeStore.changingMatterTypeOf,
                  refusal: matterBridgeStore.matterTypeRefusal,
                  onChange: (part, matterType) => matterBridgeStore.setMatterType(part, matterType),
                }}
              />
            </>
          )}

          <SettingsCard
            settings={status.settings}
            locked={status.settings_locked}
            saving={matterBridgeStore.savingSettings}
            refusal={refusalOf('settings')}
            onChange={matterBridgeStore.setSettings}
          />

          <AboutCard
            about={status.bridge}
            version={status.version}
            isBusy={matterBridgeStore.isResetting || isAskingBridge || isUnreachable}
            canChangeCode={!status.pairing && !isBridgeOffline}
          />
        </>
      )}
    </PageLayout>
  );
});

export default MatterBridgePage;
