import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Confirm } from '@/components/confirm';
import { type ErrorInfo, PageLayout } from '@/layouts/page';
import { authStore, UserRole } from '@/stores/auth';
import { configuratorStore } from '@/stores/configurator';
import {
  MatterAdviceActionKind, type MatterDeviceMetadataError, type MatterFabric, type MatterPart, matterStore,
} from '@/stores/matter';
import { uiStore } from '@/stores/ui';
import { AboutCard } from './components/about-card';
import { DevicesCard } from './components/devices-card';
import { FabricLabelDialog } from './components/fabric-label-dialog';
import { FabricsCard } from './components/fabrics-card';
import { PairingWindow } from './components/pairing-window';
import { ProblemLines } from './components/problem-lines';
import { SettingsCard } from './components/settings-card';
import { useTimes } from './hooks';
import { MATTER_MODULE_ID } from './module-id';
import { type AskedAdvice, FabricMenuAction } from './types';
import {
  configuratorSelection, fabricDisplayLabel, said, timeLeft,
} from './utils';
import './styles.css';

// What the action of an advice does, by its kind: the bridge names the kind and says the
// words, this page knows only the doing.
const ADVISED: Record<string, (_fabric: MatterFabric) => Promise<boolean>> = {
  [MatterAdviceActionKind.Reconnect]: (fabric) => matterStore.reconnect(fabric.index),
};

// No device config at all: the bridge is off the network until the configurator saves one.
const CONFIG_MISSING = 'config_missing';

// The file of the switches "give to Matter" cannot be read, and there is no last good one:
// the bridge stays off the network (Р92).
const DEVICE_METADATA_UNREAD = 'device_metadata_unread';

// The network problems this page has its own words for. Any other code means a service
// newer than the page, and then its English sentence is better than nothing.
const NETWORK_CODES = new Set(['no_ipv6', 'config_unread', CONFIG_MISSING, DEVICE_METADATA_UNREAD]);

// Said in two lines, what happened and what to do: the device config is the person's to fix.
const CONFIG_CODES = new Set(['config_unread', CONFIG_MISSING]);

/**
 * Re-renders once a second while a window is open, so the countdown moves between the
 * polls of the store. Nothing else needs a clock, so it stops as soon as the window is
 * closed.
 */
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

const MatterPage = observer(() => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  // buildMenu fills menuItems and modules in one go, so an empty menu means /ui/menu has
  // not answered yet: the module is not missing, it is still unknown.
  const isMenuLoaded = uiStore.menuItems.length > 0;
  // The route exists in any case; without this check the page would ask a service that is not there.
  const isInstalled = uiStore.modules.includes(MATTER_MODULE_ID);
  const isAdmin = authStore.hasRights(UserRole.Admin);
  const { status, isLoading, isUnreachable } = matterStore;
  // The fabric whose "unpair" button was pressed, and so the one the dialog talks about.
  const [unpairFrom, setUnpairFrom] = useState<MatterFabric | null>(null);
  // The advice whose button was pressed: what it does is asked about before it is done.
  const [asked, setAsked] = useState<AskedAdvice | null>(null);
  // The "change the code" dialog. A dialog and not a plain button because the act has a
  // cost the operator cannot see from here: an app that remembered the old code will
  // offer the wrong one afterwards.
  const [isChangingCode, setChangingCode] = useState(false);
  // The dialog of the reset: what it costs is said before it is done, not after.
  const [isAskingReset, setAskingReset] = useState(false);
  // The fabric being labelled. Kept apart from the store so that a poll arriving
  // mid-edit cannot overwrite what is being typed.
  const [labelFor, setLabelFor] = useState<MatterFabric | null>(null);
  // The code is drawn only while the bridge says the block is open: of a bridge that does
  // not answer the page knows the last state, and a credential is not shown on that.
  const pairing = isUnreachable ? null : status?.pairing ?? null;
  const now = useNow(Boolean(pairing));
  // A request about the way in or about the code is on its way: no button asks the bridge
  // for the other one meanwhile.
  const isAskingBridge = matterStore.isChangingWindow || matterStore.isRenewingCode;
  const { minute } = useTimes(Date.now() + matterStore.clockOffset);

  // The copy the bridge made of a broken file of the switches, with its date: said only when there is one.
  const badCopy = (error: MatterDeviceMetadataError | null) => (error?.bad_path && Number.isFinite(error.bad_at)
    ? ` ${t('matter.labels.device-metadata-bad-copy', { at: minute(error.bad_at), bad_path: error.bad_path })}`
    : '');

  useEffect(() => {
    if (!isInstalled || !isAdmin) {
      return undefined;
    }
    matterStore.startWatching();
    return () => matterStore.stopWatching();
  }, [isInstalled, isAdmin]);

  /**
   * Opens the card of the device of a part in the configurator. The selection is set on the store
   * of that page, which keeps it through its own load: no file of the configurator is
   * touched for this. On a narrow screen its page opens on the list, with the device
   * already selected there.
   */
  const openInConfigurator = (part: MatterPart) => {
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
    errors.push({ variant: 'danger', text: t('matter.labels.unavailable') });
  } else if (isUnreachable) {
    // A bridge that has just gone quiet is starting, and says so calmly; one that stays
    // quiet is the failure.
    errors.push(matterStore.isStarting
      ? { variant: 'info', text: t('matter.labels.starting') }
      : { variant: 'danger', text: t('matter.labels.unreachable') });
  } else {
    // Not one instead of another: each of the three is true by itself, and a person who
    // fixed the first should not find the second only then. One exception: a config that
    // is not there is said once, with the way to the page that writes it.
    const isConfigMissing = status?.network_error?.code === CONFIG_MISSING;
    // The same goes for the file of the switches.
    const isDeviceMetadataUnread = status?.network_error?.code === DEVICE_METADATA_UNREAD;
    const detail = status?.network_error?.detail;
    const deviceMetadataError = status?.device_metadata_error
      ?? (isDeviceMetadataUnread && typeof detail === 'object' ? detail : null);
    if (status?.network_error) {
      const { code } = status.network_error;
      let text: ErrorInfo['text'] = t('matter.labels.network-error', { reason: status.network_error.reason });
      if (CONFIG_CODES.has(code)) {
        text = (
          <ProblemLines
            head={t(`matter.labels.network-${code}`)}
            todo={t(`matter.labels.network-${code}-do`)}
            to="/configurator"
          />
        );
      } else if (code === DEVICE_METADATA_UNREAD) {
        // No page writes the file right: it is fixed or removed by hand, so there is no link.
        text = (
          <ProblemLines
            head={t('matter.labels.network-device_metadata_unread', { path: deviceMetadataError?.path ?? '' })}
            todo={t('matter.labels.network-device_metadata_unread-do') + badCopy(deviceMetadataError)}
          />
        );
      } else if (NETWORK_CODES.has(code)) {
        text = t(`matter.labels.network-${code}`);
      }
      errors.push({ variant: 'danger', text });
    }
    if (status?.broker_error) {
      errors.push({ variant: 'danger', text: t('matter.labels.broker-lost') });
    }
    // Said already by the line above, when that line is about the config being gone.
    if (status?.parts.config_error && !isConfigMissing) {
      // A config that cannot be read leaves the bridge working on the last good one, so
      // this is a warning over the data and not an error instead of it.
      errors.push({ variant: 'warn', text: t('matter.labels.config-error', { error: status.parts.config_error }) });
    }
    // A warning over the data. Only a bridge on the network that holds a last good choice works
    // with it, and only then does throwing a switch below write the file anew and help.
    if (status?.device_metadata_error && !isDeviceMetadataUnread) {
      const { path, reason, held } = status.device_metadata_error;
      errors.push({
        variant: 'warn',
        text: held && !status.network_error
          ? t('matter.labels.device-metadata-error', { path, reason }) + badCopy(status.device_metadata_error)
          : t('matter.labels.device-metadata-error-short', { path, reason }),
      });
    }
  }

  return (
    <PageLayout
      title={t('matter.title')}
      hasRights={isAdmin}
      isLoading={!isMenuLoaded || (isInstalled && isLoading)}
      errors={errors}
    >
      {isInstalled && status && (
        <>
          <p className="matter-subtitle">{t('matter.labels.subtitle')}</p>

          <FabricsCard
            fabrics={status.fabrics}
            parts={status.parts.list}
            fabricsSince={status.fabrics_since}
            now={Date.now() + matterStore.clockOffset}
            checkingIndex={matterStore.checkingIndex}
            failedCheckIndex={matterStore.failedCheckIndex}
            isOffline={Boolean(status.network_error) || isUnreachable}
            onAction={chooseFabricAction}
            onAdvice={(fabric, advice) => setAsked({ fabric, advice })}
            onCheck={(fabric) => matterStore.checkLink(fabric.index)}
          >
            <PairingWindow
              pairing={pairing}
              isEmpty={status.fabrics.length === 0}
              exposedCount={status.parts.exposed}
              configuredCount={status.parts.configured}
              skippedCount={status.parts.skipped}
              left={pairing ? timeLeft(pairing.closes_at, now + matterStore.clockOffset) : ''}
              isChanging={isAskingBridge}
              isOpening={matterStore.isOpeningWindow}
              hasFailed={matterStore.hasWindowFailed && !isUnreachable}
              hasExpired={matterStore.hasWindowExpired}
              isOffline={Boolean(status.network_error) || isUnreachable}
              onAdd={() => matterStore.openWindow()}
              onClose={() => matterStore.closeWindow()}
            />
          </FabricsCard>

          <DevicesCard
            parts={status.parts}
            fabrics={status.fabrics}
            // Waiting for its switches, the bridge has not gone over the config: an empty list says nothing.
            isUnread={Boolean(status.parts.config_error) || status.network_error?.code === DEVICE_METADATA_UNREAD}
            exportingDids={matterStore.exportingDids}
            failedExportDid={matterStore.failedExportDid}
            onExport={matterStore.setExport}
            onOpenInConfigurator={openInConfigurator}
          />

          <SettingsCard
            settings={status.settings}
            fixed={status.settings_fixed}
            isSaving={matterStore.isSavingSettings}
            hasFailed={matterStore.hasSettingsFailed}
            canChangeCode={!status.pairing}
            isOffline={Boolean(status.network_error) || isUnreachable}
            isCodeBusy={isAskingBridge}
            onChange={matterStore.setSettings}
            onNewCode={() => setChangingCode(true)}
          />

          <AboutCard
            about={status.bridge}
            version={status.version}
            isBusy={matterStore.isResetting || isAskingBridge || isUnreachable}
            onReset={() => setAskingReset(true)}
          />

          <Confirm
            isOpened={isAskingReset}
            heading={t('matter.labels.reset-heading')}
            variant="danger"
            acceptLabel={t('matter.buttons.reset-confirm')}
            cancelLabel={t('matter.buttons.reset-cancel')}
            isLoading={matterStore.isResetting}
            closeCallback={() => {
              setAskingReset(false);
              matterStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (await matterStore.resetBridge()) {
                setAskingReset(false);
              }
            }}
          >
            <p className="matter-dialogText">
              {status.fabrics.length > 0
                ? t('matter.labels.reset-fabrics', { count: status.fabrics.length })
                : t('matter.labels.reset-no-fabrics')}
            </p>
            {/* With no fabric there is no app to lose the bridge. */}
            {status.fabrics.length > 0 && <p className="matter-dialogText">{t('matter.labels.reset-apps')}</p>}
            <p className="matter-dialogText">{t('matter.labels.reset-ids')}</p>
            <p className="matter-dialogText matter-dialogWarn">{t('matter.labels.reset-keeps')}</p>
            {matterStore.hasResetFailed && (
              <p className="matter-dialogText matter-dialogError">{t('matter.labels.reset-failed')}</p>
            )}
          </Confirm>

          <Confirm
            isOpened={isChangingCode}
            heading={t('matter.labels.new-code-heading')}
            variant="danger"
            acceptLabel={t('matter.buttons.new-code-confirm')}
            cancelLabel={t('matter.buttons.new-code-cancel')}
            isLoading={matterStore.isRenewingCode}
            closeCallback={() => {
              setChangingCode(false);
              matterStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (await matterStore.changeCode()) {
                setChangingCode(false);
              }
            }}
          >
            <p className="matter-dialogText">{t('matter.labels.new-code-why')}</p>
            <p className="matter-dialogText matter-dialogWarn">{t('matter.labels.new-code-cost')}</p>
            {matterStore.hasCodeFailed && (
              <p className="matter-dialogText matter-dialogError">{t('matter.labels.new-code-failed')}</p>
            )}
          </Confirm>

          {/* Unpairing in the app comes first: the app then clears its own half. Unpaired
              from here, the bridge tells the app that it leaves, and not every app acts on
              that - an Aqara hub removes the bridge, a Yandex station keeps it as offline.
              See docs/ecosystems.md of wb-mqtt-matter-bridge, Я41, and docs/aqara.md, АК12. */}
          <Confirm
            isOpened={unpairFrom !== null}
            heading={t('matter.labels.unpair-heading')}
            variant="danger"
            acceptLabel={t('matter.buttons.unpair-here')}
            cancelLabel={t('matter.buttons.unpair-close')}
            isLoading={matterStore.unpairingIndex !== null}
            closeCallback={() => {
              setUnpairFrom(null);
              matterStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              if (unpairFrom && await matterStore.unpair(unpairFrom.index)) {
                setUnpairFrom(null);
              }
            }}
          >
            <p className="matter-dialogText">
              {t('matter.labels.unpair-where', { label: unpairFrom ? fabricDisplayLabel(unpairFrom, t) : '' })}
            </p>
            <p className="matter-dialogText">{t('matter.labels.unpair-why')}</p>
            <p className="matter-dialogText">{t('matter.labels.unpair-code')}</p>
            <p className="matter-dialogText matter-dialogWarn">{t('matter.labels.unpair-here-note')}</p>
            {/* The fabric still goes, but the app hears nothing: no Leave reaches it. */}
            {status.network_error && (
              <p className="matter-dialogText matter-dialogWarn">{t('matter.labels.unpair-offline')}</p>
            )}
            {matterStore.hasUnpairFailed && (
              <p className="matter-dialogText matter-dialogError">{t('matter.labels.unpair-failed')}</p>
            )}
          </Confirm>

          {/* The action of an advice. The question is in the words of the bridge; once the
              fabric is gone the dialog has nothing left to talk about and closes, and a
              way in that did not open is said where the way in is. */}
          <Confirm
            isOpened={asked !== null}
            heading={asked ? said(asked.advice.action.label, i18n.language) : ''}
            acceptLabel={asked ? said(asked.advice.action.label, i18n.language) : ''}
            cancelLabel={t('matter.buttons.advice-cancel')}
            isLoading={matterStore.unpairingIndex !== null || matterStore.isOpeningWindow}
            closeCallback={() => {
              setAsked(null);
              matterStore.forgetDialogFailures();
            }}
            confirmCallback={async () => {
              const isDone = asked && await ADVISED[asked.advice.action.kind]?.(asked.fabric);
              if (isDone || !matterStore.hasUnpairFailed) {
                setAsked(null);
              }
            }}
          >
            <p className="matter-dialogText">
              {t('matter.labels.advice-fabric', { label: asked ? fabricDisplayLabel(asked.fabric, t) : '' })}
            </p>
            <p className="matter-dialogText">{asked ? said(asked.advice.action.confirm, i18n.language) : ''}</p>
            {matterStore.hasUnpairFailed && (
              <p className="matter-dialogText matter-dialogError">{t('matter.labels.unpair-failed')}</p>
            )}
          </Confirm>

          <FabricLabelDialog
            fabric={labelFor}
            onClose={() => {
              setLabelFor(null);
              matterStore.forgetDialogFailures();
            }}
          />
        </>
      )}
    </PageLayout>
  );
});

export default MatterPage;
