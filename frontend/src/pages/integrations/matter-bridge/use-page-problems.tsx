import { useTranslation } from 'react-i18next';
import { type ErrorInfo } from '@/layouts/page';
import {
  type MatterBridgeDeviceMetadataError, MatterBridgeNetworkErrorCode, matterBridgeStore,
} from '@/stores/matter-bridge';
import { ProblemLines } from './components/common';
import { useTimes } from './hooks';
import type { PageProblemsOptions } from './types';

const KNOWN_NETWORK_CODES = new Set<string>(Object.values(MatterBridgeNetworkErrorCode));

const CODES_FIXED_IN_CONFIGURATOR = new Set<string>([
  MatterBridgeNetworkErrorCode.ConfigMissing,
  MatterBridgeNetworkErrorCode.NothingToExpose,
]);

const CONFIGURATOR = '/integrations/device-configurator';

export const usePageProblems = ({ isMenuLoaded, isInstalled }: PageProblemsOptions): ErrorInfo[] => {
  const { t } = useTranslation();
  const { status, isUnreachable } = matterBridgeStore;
  const { minute } = useTimes(Date.now());
  const label = (key: string, params: Record<string, unknown> = {}) => t(`matter-bridge.labels.${key}`, params);

  // Every message is a short head - what happened - and what to do under it.
  const problem = (variant: string, key: string, todo: string = label(`${key}-do`), to?: string): ErrorInfo => ({
    variant, text: <ProblemLines head={label(key)} todo={todo} to={to} />,
  });

  const brokenFileCopyNote = (error: MatterBridgeDeviceMetadataError | null) => (
    error?.bad_path && Number.isFinite(error.bad_at)
      ? ` ${label('device-metadata-bad-copy', { at: minute(error.bad_at), bad_path: error.bad_path })}`
      : ''
  );

  if (isMenuLoaded && !isInstalled) {
    return [problem('danger', 'unavailable')];
  }
  if (matterBridgeStore.isStarting) {
    return [problem('info', 'starting')];
  }
  if (isUnreachable) {
    return [problem('danger', 'unreachable')];
  }
  if (matterBridgeStore.packageToUpdate) {
    const older = matterBridgeStore.packageToUpdate === 'wb-mqtt-homeui' ? 'page' : 'bridge';
    return [problem('danger', `version-mismatch-${older}-older`)];
  }

  const errors: ErrorInfo[] = [];
  const networkCode = status?.network_error?.code;
  const isConfigUnread = networkCode === MatterBridgeNetworkErrorCode.ConfigUnread;
  if (status?.network_error) {
    const { code, reason } = status.network_error;
    const isNothingToExpose = code === MatterBridgeNetworkErrorCode.NothingToExpose;
    const isPaired = status.fabrics.length > 0;
    let variant = 'danger';
    if (isNothingToExpose) {
      variant = isPaired ? 'warn' : 'info';
    }
    if (CODES_FIXED_IN_CONFIGURATOR.has(code)) {
      const todo = [
        label(`network-${code}-do`), isNothingToExpose && isPaired && label('network-nothing_to_expose-paired'),
      ].filter(Boolean).join(' ');
      errors.push(problem(variant, `network-${code}`, todo, CONFIGURATOR));
    } else if (code === MatterBridgeNetworkErrorCode.DeviceMetadataUnread) {
      const error = status.device_metadata_error;
      const isRewritable = error?.held === true;
      const todo = label(`network-device_metadata_unread-do${isRewritable ? '-held' : ''}`, { path: error?.path ?? '' })
        + brokenFileCopyNote(error);
      errors.push(problem(variant, 'network-device_metadata_unread', todo, isRewritable ? CONFIGURATOR : undefined));
    } else if (isConfigUnread) {
      const why = status.parts.config_error ? `${label('problem-reason', { reason: status.parts.config_error })} ` : '';
      errors.push(problem(variant, 'network-config_unread', why + label('network-config_unread-do')));
    } else if (KNOWN_NETWORK_CODES.has(code)) {
      errors.push(problem(variant, `network-${code}`));
    } else {
      const why = label('problem-reason', { reason });
      errors.push(problem(variant, 'network-error', `${why} ${label('network-error-do')}`));
    }
  }
  if (status?.broker_error) {
    errors.push(problem('danger', 'broker-lost'));
  }
  const isConfigMissing = networkCode === MatterBridgeNetworkErrorCode.ConfigMissing;
  if (status?.parts.config_error && !isConfigMissing && !isConfigUnread) {
    const why = label('problem-reason', { reason: status.parts.config_error });
    errors.push(problem('warn', 'config-error', `${why} ${label('config-error-do')}`));
  }
  if (status?.device_metadata_error && networkCode !== MatterBridgeNetworkErrorCode.DeviceMetadataUnread) {
    const { path, reason } = status.device_metadata_error;
    const file = label('problem-file', { path, reason });
    errors.push(problem('warn', 'device-metadata-error', `${file} ${label('device-metadata-error-do')}`));
  }
  if (status?.settings_error) {
    const { code, path, reason } = status.settings_error;
    const head = t(`matter-bridge.labels.settings-error-${code}`, { defaultValue: label('settings-error') });
    const consequence = t(
      `matter-bridge.labels.settings-error-${code}-do`, { defaultValue: label('settings-error-do') },
    );
    const todo = `${label('problem-file', { path, reason })} ${consequence}`;
    errors.push({ variant: 'warn', text: <ProblemLines head={head} todo={todo} /> });
  }
  return errors;
};
