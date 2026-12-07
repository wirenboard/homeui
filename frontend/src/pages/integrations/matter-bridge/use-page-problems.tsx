import { useTranslation } from 'react-i18next';
import { type ErrorInfo } from '@/layouts/page';
import { type MatterBridgeDeviceMetadataError, matterBridgeStore } from '@/stores/matter-bridge';
import { ProblemLines } from './components/common';
import { useTimes } from './hooks';
import type { PageProblemsOptions } from './types';
import { DEVICE_METADATA_UNREAD } from './utils';

const CONFIG_MISSING = 'config_missing';

// Codes said in one sentence of the page; the others above have lines of their own.
const NETWORK_CODES = new Set(['no_ipv6']);

// Said with a link to the configurator: what fixes them is done there.
const CONFIG_CODES = new Set(['config_unread', CONFIG_MISSING, 'device_metadata_missing']);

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
  if (isUnreachable) {
    return [matterBridgeStore.isStarting
      ? { variant: 'info', text: t('matter-bridge.labels.starting') }
      : { variant: 'danger', text: t('matter-bridge.labels.unreachable') }];
  }

  // All at once, so the second is not found only after the first is fixed; a missing file is said once.
  const errors: ErrorInfo[] = [];
  const isConfigMissing = status?.network_error?.code === CONFIG_MISSING;
  const isDeviceMetadataUnread = status?.network_error?.code === DEVICE_METADATA_UNREAD;
  if (status?.network_error) {
    const { code } = status.network_error;
    // Any other code is a newer bridge: its own sentence is better than nothing.
    let text: ErrorInfo['text'] = t('matter-bridge.labels.network-error', { reason: status.network_error.reason });
    if (CONFIG_CODES.has(code)) {
      text = (
        <ProblemLines
          head={t(`matter-bridge.labels.network-${code}`)}
          todo={t(`matter-bridge.labels.network-${code}-do`)}
          to="/integrations/device-configurator"
        />
      );
    } else if (code === DEVICE_METADATA_UNREAD) {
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
  // Only a bridge on the network with a last good choice is helped by a switch below writing the file anew.
  if (status?.device_metadata_error && !isDeviceMetadataUnread) {
    const { path, reason, held } = status.device_metadata_error;
    errors.push({
      variant: 'warn',
      text: held && !status.network_error
        ? t('matter-bridge.labels.device-metadata-error', { path, reason })
          + brokenFileCopyNote(status.device_metadata_error)
        : t('matter-bridge.labels.device-metadata-error-short', { path, reason }),
    });
  }
  return errors;
};
