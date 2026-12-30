import { useTranslation } from 'react-i18next';
import { type ErrorInfo } from '@/layouts/page';
import {
  type MatterBridgeConnectorConfigError, MatterBridgeNetworkAdvice, MatterBridgeNetworkErrorCode,
  MatterBridgeServiceStatusPrefix, matterBridgeStore,
} from '@/stores/matter-bridge';
import { ProblemLines } from './components/common';
import { useTimes } from './hooks';
import type { PageProblemsOptions } from './types';
import { isWaitingForNetwork, networkCardItems, networkErrorKey } from './utils';

const KNOWN_NETWORK_CODES = new Set<string>(Object.values(MatterBridgeNetworkErrorCode));

const KNOWN_ADVICE = new Set<string>(Object.values(MatterBridgeNetworkAdvice));

const CODES_WITH_CARDS = new Set<string>([
  MatterBridgeNetworkErrorCode.NoNetwork,
  MatterBridgeNetworkErrorCode.Ipv6Disabled,
]);

const CODES_FIXED_IN_CONFIGURATOR = new Set<string>([
  MatterBridgeNetworkErrorCode.ConfigMissing,
  MatterBridgeNetworkErrorCode.NotConfigured,
  MatterBridgeNetworkErrorCode.NothingToExpose,
]);

const CONFIGURATOR = '/integrations/device-configurator';

// A word of no family is red, as the bridge itself says error_ for a code it does not know.
// warning_ is yellow only over paired fabrics, whose apps lose the bridge meanwhile; the bridge says the same word
// without them.
const variantOfServiceStatus = (serviceStatus: string, isPaired: boolean): string => {
  if (serviceStatus.startsWith(MatterBridgeServiceStatusPrefix.WaitingFor)) {
    return 'info';
  }
  if (serviceStatus.startsWith(MatterBridgeServiceStatusPrefix.Warning)) {
    return isPaired ? 'warn' : 'info';
  }
  return 'danger';
};

export const usePageProblems = ({ isMenuLoaded, isInstalled }: PageProblemsOptions): ErrorInfo[] => {
  const { t } = useTranslation();
  const { status, isUnreachable } = matterBridgeStore;
  const { minute } = useTimes(Date.now());
  const label = (key: string, params: Record<string, unknown> = {}) => t(`matter-bridge.labels.${key}`, params);

  const problem = (variant: string, key: string, todo: string = label(`${key}-do`), to?: string): ErrorInfo => ({
    variant, text: <ProblemLines head={label(key)} todo={todo} to={to} />,
  });

  const brokenFileCopyNote = (error: MatterBridgeConnectorConfigError | null) => (
    error?.bad_path && Number.isFinite(error.bad_at)
      ? ` ${label('connector-config-bad-copy', { at: minute(error.bad_at), bad_path: error.bad_path })}`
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
    const {
      code, reason, cards, advice,
    } = status.network_error;
    const isNothingToExpose = code === MatterBridgeNetworkErrorCode.NothingToExpose;
    const isPaired = (status.fabrics?.length ?? 0) > 0;
    const variant = variantOfServiceStatus(status.service_status, isPaired);
    if (CODES_FIXED_IN_CONFIGURATOR.has(code)) {
      const todo = [
        label(`network-${code}-do`), isNothingToExpose && isPaired && label('network-nothing_to_expose-paired'),
      ].filter(Boolean).join(' ');
      errors.push(problem(variant, `network-${code}`, todo, CONFIGURATOR));
    } else if (code === MatterBridgeNetworkErrorCode.ConnectorConfigUnread) {
      const error = status.connector_config_error;
      const isRewritable = error?.has_last_good === true;
      const todoKey = `network-connector_config_unread-do${isRewritable ? '-rewritable' : ''}`;
      const todo = label(todoKey, { path: error?.path ?? '' })
        + brokenFileCopyNote(error);
      errors.push(problem(variant, 'network-connector_config_unread', todo, isRewritable ? CONFIGURATOR : undefined));
    } else if (isConfigUnread) {
      const why = status.parts.config_error ? `${label('problem-reason', { reason: status.parts.config_error })} ` : '';
      errors.push(problem(variant, 'network-config_unread', why + label('network-config_unread-do')));
    } else if (CODES_WITH_CARDS.has(code)) {
      const key = networkErrorKey(code, status.service_status);
      // While the bridge says it waits, nobody has to check anything yet.
      const isAdvised = KNOWN_ADVICE.has(advice) && !isWaitingForNetwork(code, status.service_status);
      const items = networkCardItems(cards, t);
      const todo = [label(`${key}-do`), items.length === 0 && label('card-none-do')].filter(Boolean).join(' ');
      errors.push({
        variant,
        text: (
          <ProblemLines
            head={label(key)}
            todo={todo}
            list={items.length > 0 ? { head: label('card-list'), items } : undefined}
            advice={isAdvised ? label(`card-advice-${advice}`) : undefined}
          />
        ),
      });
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
  if (status?.parts.config_error && !isConfigUnread) {
    const why = label('problem-reason', { reason: status.parts.config_error });
    errors.push(problem('warn', 'config-error', `${why} ${label('config-error-do')}`));
  }
  if (status?.connector_config_error && networkCode !== MatterBridgeNetworkErrorCode.ConnectorConfigUnread) {
    const { path, reason } = status.connector_config_error;
    const file = label('problem-file', { path, reason });
    errors.push(problem('warn', 'connector-config-error', `${file} ${label('connector-config-error-do')}`));
  }
  return errors;
};
