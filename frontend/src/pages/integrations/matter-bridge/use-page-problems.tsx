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
  MatterBridgeNetworkErrorCode.DeviceMetadataMissing,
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
    // Any other code is a newer bridge: its own sentence is better than nothing.
    let text: ErrorInfo['text'] = t('matter-bridge.labels.network-error', { reason: status.network_error.reason });
    if (CODES_FIXED_IN_CONFIGURATOR.has(code)) {
      text = (
        <ProblemLines
          head={t(`matter-bridge.labels.network-${code}`)}
          todo={t(`matter-bridge.labels.network-${code}-do`)}
          to="/integrations/device-configurator"
        />
      );
    } else if (code === MatterBridgeNetworkErrorCode.DeviceMetadataUnread) {
      // No page writes the file right: it is fixed or removed by hand, so there is no link.
      text = (
        <ProblemLines
          head={t(
            'matter-bridge.labels.network-device_metadata_unread', { path: status.device_metadata_error?.path ?? '' },
          )}
          todo={t('matter-bridge.labels.network-device_metadata_unread-do')
            + brokenFileCopyNote(status.device_metadata_error)}
        />
      );
    } else if (ONE_SENTENCE_CODES.has(code)) {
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
  if (status?.device_metadata_error && !isDeviceMetadataUnread) {
    const { path, reason, held } = status.device_metadata_error;
    const canSwitchRewriteFile = held && !status.network_error;
    errors.push({
      variant: 'warn',
      text: canSwitchRewriteFile
        ? t('matter-bridge.labels.device-metadata-error', { path, reason })
          + brokenFileCopyNote(status.device_metadata_error)
        : t('matter-bridge.labels.device-metadata-error-short', { path, reason }),
    });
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
