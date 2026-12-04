import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Confirm } from '@/components/confirm';
import { type ErrorInfo, PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { configuratorStore } from '@/stores/configurator';
import {
  MatterBridgeAdviceActionKind, type MatterBridgeDeviceMetadataError, type MatterFabric, type MatterBridgePart,
  matterBridgeStore,
} from '@/stores/matter-bridge';
import { uiStore } from '@/stores/ui';
import { AboutCard } from './components/about-card';
import { DevicesCard } from './components/devices-card';
import { FabricLabelDialog } from './components/fabric-label-dialog';
import { FabricsCard } from './components/fabrics-card';
import { PairingWindow } from './components/pairing-window';
import { ProblemLines } from './components/problem-lines';
import { SettingsCard } from './components/settings-card';
import { useTimes } from './hooks';
import { MATTER_BRIDGE_MODULE_ID } from './module-id';
import { type AskedAdvice, FabricMenuAction } from './types';
import {
  configuratorSelection, fabricDisplayLabel, said, timeLeft,
} from './utils';
import './styles.css';

// The bridge names the kind and says the words, this page knows only the doing.
const ADVISED: Record<string, (_fabric: MatterFabric) => Promise<boolean>> = {
  [MatterBridgeAdviceActionKind.Reconnect]: (fabric) => matterBridgeStore.reconnect(fabric.index),
};

const CONFIG_MISSING = 'config_missing';

// The file of the switches "give to Matter" cannot be read, and there is no last good one.
const DEVICE_METADATA_UNREAD = 'device_metadata_unread';

// Any other code means a service newer than the page, and then its English sentence is better than nothing.
const NETWORK_CODES = new Set(['no_ipv6', 'config_unread', CONFIG_MISSING, DEVICE_METADATA_UNREAD]);

const CONFIG_CODES = new Set(['config_unread', CONFIG_MISSING]);

/** Re-renders once a second while a window is open, so the countdown moves between the polls. */
const useNow = (isTicking: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isTicking) {
      return undefined;
    }
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isTicking]);
  return now;
};

const MatterBridgePage = observer(() => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // buildMenu fills menuItems and modules in one go, so an empty menu means /ui/menu has
  // not answered yet: the module is not missing, it is still unknown.
  const isMenuLoaded = uiStore.menuItems.length > 0;
  const isInstalled = uiStore.modules.includes(MATTER_BRIDGE_MODULE_ID);
  const isAdmin = authStore.hasRights(UserRole.Admin);
  const { status, isLoading, isUnreachable } = matterBridgeStore;
  const [unpairFrom, setUnpairFrom] = useState<MatterFabric | null>(null);
  const [asked, setAsked] = useState<AskedAdvice | null>(null);
  // A dialog and not a plain button: an app that remembered the old code will offer the wrong one afterwards.
  const [isChangingCode, setChangingCode] = useState(false);
  const [isAskingReset, setAskingReset] = useState(false);
  // Kept apart from the store so that a poll arriving mid-edit cannot overwrite what is being typed.
  const [labelFor, setLabelFor] = useState<MatterFabric | null>(null);
  // Of a bridge that does not answer the page knows the last state, and a credential is not shown on that.
  const pairing = isUnreachable ? null : status?.pairing ?? null;
  const now = useNow(Boolean(pairing));
  const isAskingBridge = matterBridgeStore.isChangingWindow || matterBridgeStore.isRenewingCode;
  const { minute } = useTimes(Date.now() + matterBridgeStore.clockOffset);

  const badCopy = (error: MatterBridgeDeviceMetadataError | null) => (error?.bad_path && Number.isFinite(error.bad_at)
    ? ` ${t('matter-bridge.labels.device-metadata-bad-copy', { at: minute(error.bad_at), bad_path: error.bad_path })}`
    : '');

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
    navigate('/configurator');
  };

  const chooseFabricAction = (fabric: MatterFabric, action: FabricMenuAction) => {
    if (action === FabricMenuAction.Unpair) {
      setUnpairFrom(fabric);
      return;
    }
    setLabelFor(fabric);
  };

  const errors: ErrorInfo[] = [];
  if (isMenuLoaded && !isInstalled) {
    errors.push({ variant: 'danger', text: t('matter-bridge.labels.unavailable') });
  } else if (isUnreachable) {
    errors.push(matterBridgeStore.isStarting
      ? { variant: 'info', text: t('matter-bridge.labels.starting') }
      : { variant: 'danger', text: t('matter-bridge.labels.unreachable') });
  } else {
    // Not one instead of another: a person who fixed the first should not find the second only
    // then. A config or a file of the switches that is not there is said once.
    const isConfigMissing = status?.network_error?.code === CONFIG_MISSING;
    const isDeviceMetadataUnread = status?.network_error?.code === DEVICE_METADATA_UNREAD;
    if (status?.network_error) {
      const { code } = status.network_error;
      let text: ErrorInfo['text'] = t('matter-bridge.labels.network-error', { reason: status.network_error.reason });
      if (CONFIG_CODES.has(code)) {
        text = (
          <ProblemLines
            head={t(`matter-bridge.labels.network-${code}`)}
            todo={t(`matter-bridge.labels.network-${code}-do`)}
            to="/configurator"
          />
        );
      } else if (code === DEVICE_METADATA_UNREAD) {
        // No page writes the file right: it is fixed or removed by hand, so there is no link.
        text = (
          <ProblemLines
            head={t(
              'matter-bridge.labels.network-device_metadata_unread', { path: status.device_metadata_error?.path ?? '' },
            )}
            todo={t('matter-bridge.labels.network-device_metadata_unread-do') + badCopy(status.device_metadata_error)}
          />
        );
      } else if (NETWORK_CODES.has(code)) {
        text = t(`matter-bridge.labels.network-${code}`);
      }
      errors.push({ variant: 'danger', text });
    }
    if (status?.broker_error) {
      errors.push({ variant: 'danger', text: t('matter-bridge.labels.broker-lost') });
    }
    if (status?.parts.config_error && !isConfigMissing) {
      // The bridge works on the last good config: a warning over the data, not an error instead of it.
      errors.push({
        variant: 'warn', text: t('matter-bridge.labels.config-error', { error: status.parts.config_error }),
      });
    }
    // Only a bridge on the network that holds a last good choice works with it, and only then does
    // throwing a switch below write the file anew and help.
    if (status?.device_metadata_error && !isDeviceMetadataUnread) {
      const { path, reason, held } = status.device_metadata_error;
      errors.push({
        variant: 'warn',
        text: held && !status.network_error
          ? t('matter-bridge.labels.device-metadata-error', { path, reason }) + badCopy(status.device_metadata_error)
          : t('matter-bridge.labels.device-metadata-error-short', { path, reason }),
      });
    }
  }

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
            now={Date.now() + matterBridgeStore.clockOffset}
            checkingIndex={matterBridgeStore.checkingIndex}
            failedCheckIndex={matterBridgeStore.failedCheckIndex}
            isOffline={Boolean(status.network_error) || isUnreachable}
            onAction={chooseFabricAction}
            onAdvice={(fabric, advice) => setAsked({ fabric, advice })}
            onCheck={(fabric) => matterBridgeStore.checkLink(fabric.index)}
          >
            <PairingWindow
              pairing={pairing}
              isEmpty={status.fabrics.length === 0}
              exposedCount={status.parts.exposed}
              configuredCount={status.parts.configured}
              skippedCount={status.parts.skipped}
              left={pairing ? timeLeft(pairing.closes_at, now + matterBridgeStore.clockOffset) : ''}
              isChanging={isAskingBridge}
              isOpening={matterBridgeStore.isOpeningWindow}
              hasFailed={matterBridgeStore.hasWindowFailed && !isUnreachable}
              hasExpired={matterBridgeStore.hasWindowExpired}
              isOffline={Boolean(status.network_error) || isUnreachable}
              onAdd={() => matterBridgeStore.openWindow()}
              onClose={() => matterBridgeStore.closeWindow()}
            />
          </FabricsCard>

          <DevicesCard
            parts={status.parts}
            fabrics={status.fabrics}
            // Waiting for its switches, the bridge has not gone over the config: an empty list says nothing.
            isUnread={Boolean(status.parts.config_error) || status.network_error?.code === DEVICE_METADATA_UNREAD}
            exportingDids={matterBridgeStore.exportingDids}
            failedExportDid={matterBridgeStore.failedExportDid}
            onExport={matterBridgeStore.setExport}
            onOpenInConfigurator={openInConfigurator}
          />

          <SettingsCard
            settings={status.settings}
            fixed={status.settings_fixed}
            isSaving={matterBridgeStore.isSavingSettings}
            hasFailed={matterBridgeStore.hasSettingsFailed}
            canChangeCode={!status.pairing}
            isOffline={Boolean(status.network_error) || isUnreachable}
            isCodeBusy={isAskingBridge}
            onChange={matterBridgeStore.setSettings}
            onNewCode={() => setChangingCode(true)}
          />

          <AboutCard
            about={status.bridge}
            version={status.version}
            isBusy={matterBridgeStore.isResetting || isAskingBridge || isUnreachable}
            onReset={() => setAskingReset(true)}
          />

          <Confirm
            isOpened={isAskingReset}
            heading={t('matter-bridge.labels.reset-heading')}
            variant="danger"
            acceptLabel={t('matter-bridge.buttons.reset-confirm')}
            cancelLabel={t('matter-bridge.buttons.cancel')}
            isLoading={matterBridgeStore.isResetting}
            closeCallback={() => {
              setAskingReset(false);
              matterBridgeStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (await matterBridgeStore.resetBridge()) {
                setAskingReset(false);
              }
            }}
          >
            <p className="matterBridge-dialogText">
              {status.fabrics.length > 0
                ? t('matter-bridge.labels.reset-fabrics', { count: status.fabrics.length })
                : t('matter-bridge.labels.reset-no-fabrics')}
            </p>
            {status.fabrics.length > 0 && (
              <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-apps')}</p>
            )}
            <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-ids')}</p>
            <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.reset-keeps')}</p>
            {matterBridgeStore.hasResetFailed && (
              <p className="matterBridge-dialogText matterBridge-dialogError">
                {t('matter-bridge.labels.reset-failed')}
              </p>
            )}
          </Confirm>

          <Confirm
            isOpened={isChangingCode}
            heading={t('matter-bridge.labels.new-code-heading')}
            variant="danger"
            acceptLabel={t('matter-bridge.buttons.new-code-confirm')}
            cancelLabel={t('matter-bridge.buttons.new-code-cancel')}
            isLoading={matterBridgeStore.isRenewingCode}
            closeCallback={() => {
              setChangingCode(false);
              matterBridgeStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (await matterBridgeStore.changeCode()) {
                setChangingCode(false);
              }
            }}
          >
            <p className="matterBridge-dialogText">{t('matter-bridge.labels.new-code-why')}</p>
            <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.new-code-cost')}</p>
            {matterBridgeStore.hasCodeFailed && (
              <p className="matterBridge-dialogText matterBridge-dialogError">
                {t('matter-bridge.labels.new-code-failed')}
              </p>
            )}
          </Confirm>

          {/* Unpairing in the app comes first: an Aqara hub acts on Leave, a Yandex station keeps
              the bridge as offline. */}
          <Confirm
            isOpened={unpairFrom !== null}
            heading={t('matter-bridge.labels.unpair-heading')}
            variant="danger"
            acceptLabel={t('matter-bridge.buttons.unpair-here')}
            cancelLabel={t('common.buttons.close')}
            isLoading={matterBridgeStore.unpairingIndex !== null}
            closeCallback={() => {
              setUnpairFrom(null);
              matterBridgeStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (unpairFrom && await matterBridgeStore.unpair(unpairFrom.index)) {
                setUnpairFrom(null);
              }
            }}
          >
            <p className="matterBridge-dialogText">
              {t('matter-bridge.labels.unpair-where', { label: unpairFrom ? fabricDisplayLabel(unpairFrom, t) : '' })}
            </p>
            <p className="matterBridge-dialogText">{t('matter-bridge.labels.unpair-why')}</p>
            <p className="matterBridge-dialogText">{t('matter-bridge.labels.unpair-code')}</p>
            <p className="matterBridge-dialogText matterBridge-dialogWarn">
              {t('matter-bridge.labels.unpair-here-note')}
            </p>
            {/* The fabric still goes, but the app hears nothing: no Leave reaches it. */}
            {status.network_error && (
              <p className="matterBridge-dialogText matterBridge-dialogWarn">
                {t('matter-bridge.labels.unpair-offline')}
              </p>
            )}
            {matterBridgeStore.hasUnpairFailed && (
              <p className="matterBridge-dialogText matterBridge-dialogError">
                {t('matter-bridge.labels.unpair-failed')}
              </p>
            )}
          </Confirm>

          {/* Once the fabric is gone the dialog closes, and a way in that did not open is said
              where the way in is. */}
          <Confirm
            isOpened={asked !== null}
            heading={asked ? said(asked.advice.action.label, i18n.language) : ''}
            acceptLabel={asked ? said(asked.advice.action.label, i18n.language) : ''}
            cancelLabel={t('matter-bridge.buttons.cancel')}
            isLoading={matterBridgeStore.unpairingIndex !== null || matterBridgeStore.isOpeningWindow}
            closeCallback={() => {
              setAsked(null);
              matterBridgeStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              const isDone = asked && await ADVISED[asked.advice.action.kind]?.(asked.fabric);
              if (isDone || !matterBridgeStore.hasUnpairFailed) {
                setAsked(null);
              }
            }}
          >
            <p className="matterBridge-dialogText">
              {t('matter-bridge.labels.advice-fabric', { label: asked ? fabricDisplayLabel(asked.fabric, t) : '' })}
            </p>
            <p className="matterBridge-dialogText">{asked ? said(asked.advice.action.confirm, i18n.language) : ''}</p>
            {matterBridgeStore.hasUnpairFailed && (
              <p className="matterBridge-dialogText matterBridge-dialogError">
                {t('matter-bridge.labels.unpair-failed')}
              </p>
            )}
          </Confirm>

          <FabricLabelDialog
            fabric={labelFor}
            onClose={() => {
              setLabelFor(null);
              matterBridgeStore.forgetDialogFailures();
            }}
          />
        </>
      )}
    </PageLayout>
  );
});

export default MatterBridgePage;
