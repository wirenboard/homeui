import { useTranslation } from 'react-i18next';
import { type ErrorInfo } from '@/layouts/page';
import {
  type MatterBridgeDeviceMetadataError, MatterBridgeNetworkErrorCode, matterBridgeStore,
} from '@/stores/matter-bridge';
import { ProblemLines } from './components/common';
import { useTimes } from './hooks';
import type { PageProblemsOptions } from './types';

const ONE_SENTENCE_CODES = new Set<string>([MatterBridgeNetworkErrorCode.NoIpv6]);

const CODES_FIXED_IN_CONFIGURATOR = new Set<string>([
  MatterBridgeNetworkErrorCode.ConfigUnread,
  MatterBridgeNetworkErrorCode.ConfigMissing,
  MatterBridgeNetworkErrorCode.NothingToExpose,
]);

export const usePageProblems = ({ isMenuLoaded, isInstalled }: PageProblemsOptions): ErrorInfo[] => {
  const { t } = useTranslation();
  const { status, isUnreachable } = matterBridgeStore;
  const { minute } = useTimes(Date.now());

  const brokenFileCopyNote = (error: MatterBridgeDeviceMetadataError | null) => (
    error?.bad_path && Number.isFinite(error.bad_at)
      ? ` ${t('matter-bridge.labels.device-metadata-bad-copy', { at: minute(error.bad_at), bad_path: error.bad_path })}`
      : ''
  );

  if (isMenuLoaded && !isInstalled) {
    return [{ variant: 'danger', text: t('matter-bridge.labels.unavailable') }];
  }
  if (matterBridgeStore.isStarting) {
    return [{ variant: 'info', text: t('matter-bridge.labels.starting') }];
  }
  if (isUnreachable) {
    return [{ variant: 'danger', text: t('matter-bridge.labels.unreachable') }];
  }
  if (matterBridgeStore.packageToUpdate) {
    return [{
      variant: 'danger',
      text: t('matter-bridge.labels.version-mismatch', { package: matterBridgeStore.packageToUpdate }),
    }];
  }

  // All at once, so the second is not found only after the first is fixed; a missing file is said once.
  const errors: ErrorInfo[] = [];
  const isConfigMissing = status?.network_error?.code === MatterBridgeNetworkErrorCode.ConfigMissing;
  const isDeviceMetadataUnread = status?.network_error?.code === MatterBridgeNetworkErrorCode.DeviceMetadataUnread;
  if (status?.network_error) {
    const { code } = status.network_error;
    const isNothingToExpose = code === MatterBridgeNetworkErrorCode.NothingToExpose;
    const isPaired = status.fabrics.length > 0;
    // Any other code is a newer bridge: its own sentence is better than nothing.
    let text: ErrorInfo['text'] = t('matter-bridge.labels.network-error', { reason: status.network_error.reason });
    if (CODES_FIXED_IN_CONFIGURATOR.has(code)) {
      text = (
        <ProblemLines
          head={t(`matter-bridge.labels.network-${code}`)}
          todo={[
            t(`matter-bridge.labels.network-${code}-do`),
            isNothingToExpose && isPaired && t('matter-bridge.labels.network-nothing_to_expose-paired'),
          ].filter(Boolean).join(' ')}
          to="/integrations/device-configurator"
        />
      );
    } else if (code === MatterBridgeNetworkErrorCode.DeviceMetadataUnread) {
      // A bridge that remembers the last good switches writes the file anew once one is thrown.
      const isRewritable = status.device_metadata_error?.held === true;
      const todo = `matter-bridge.labels.network-device_metadata_unread-do${isRewritable ? '-held' : ''}`;
      text = (
        <ProblemLines
          head={t(
            'matter-bridge.labels.network-device_metadata_unread', { path: status.device_metadata_error?.path ?? '' },
          )}
          todo={t(todo) + brokenFileCopyNote(status.device_metadata_error)}
          to={isRewritable ? '/integrations/device-configurator' : undefined}
        />
      );
    } else if (ONE_SENTENCE_CODES.has(code)) {
      text = t(`matter-bridge.labels.network-${code}`);
    }
    let variant = 'danger';
    if (isNothingToExpose) {
      variant = isPaired ? 'warn' : 'info';
    }
    errors.push({ variant, text });
  }
  if (status?.broker_error) {
    errors.push({ variant: 'danger', text: t('matter-bridge.labels.broker-lost') });
  }
  if (status?.parts.config_error && !isConfigMissing) {
    // Beside the network error, which says the bridge is off: this one says what cannot be parsed.
    errors.push({
      variant: 'warn', text: t('matter-bridge.labels.config-error', { error: status.parts.config_error }),
    });
  }
  if (status?.device_metadata_error && !isDeviceMetadataUnread) {
    // Beside a network error of another file, which comes first: said briefly, what to do is said there.
    const { path, reason } = status.device_metadata_error;
    errors.push({ variant: 'warn', text: t('matter-bridge.labels.device-metadata-error', { path, reason }) });
  }
  if (status?.settings_error) {
    // The settings card shows the settings that hold; this says why they may not be the ones kept.
    const { code, path, reason } = status.settings_error;
    errors.push({
      variant: 'warn',
      text: t(`matter-bridge.labels.settings-error-${code}`, {
        path, reason, defaultValue: t('matter-bridge.labels.settings-error', { path, reason }),
      }),
    });
  }
  return errors;
};
