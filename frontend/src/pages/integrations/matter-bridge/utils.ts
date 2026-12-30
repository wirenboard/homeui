import { type TFunction } from 'i18next';
import { getLanguage } from '@/i18n/languages';
import { deviceLink } from '@/pages/integrations/device-configurator/device-link';
import {
  type MatterBridgeAction, type MatterBridgeAnswer, type MatterBridgeConfigDevice, type MatterBridgeControllerRole,
  type MatterBridgeDeviceType, type MatterBridgeFabric, type MatterBridgeLabel, type MatterBridgeMatterTypeLockCode,
  type MatterBridgeNetworkCard, MatterBridgeNetworkErrorCode, type MatterBridgeOutcome,
  type MatterBridgePairing, type MatterBridgePart, type MatterBridgePartKey,
  type MatterBridgeReading, type MatterBridgeRefusal, MatterBridgeServiceStatus, type MatterBridgeSettingLockReason,
  type MatterBridgeStatus, type MatterBridgeWords,
} from '@/stores/matter-bridge/types';
import type { MatterName } from './types';

export const inPageLanguage = (words: MatterBridgeWords, language: string) => (
  words[getLanguage(language).code as keyof MatterBridgeWords] ?? words.en
);

export const STATUS_OF_ANSWER: Record<MatterBridgeAnswer, MatterBridgeOutcome> = {
  yes: 'ok', no: 'error', wildcard: 'off', none: 'off',
};

export const bridgeWord = (key: string, code: string, t: TFunction, options: Record<string, unknown> = {}) => (
  t(key, { ...options, defaultValue: t('matter-bridge.labels.unknown-value', { value: code }) })
);

// Grouped by state, in the order the bridge lists the cards: on a controller several cards say the same.
export const networkCardsText = (cards: MatterBridgeNetworkCard[] | null, t: TFunction): string => {
  if (!cards?.length) {
    return t('matter-bridge.labels.card-none-do');
  }
  const namesByState = cards.reduce(
    (groups, { name, state }) => groups.set(state, [...(groups.get(state) ?? []), name]),
    new Map<string, string[]>(),
  );
  return t('matter-bridge.labels.card-list', {
    cards: [...namesByState]
      .map(([state, names]) => `${names.join(', ')} — ${bridgeWord(`matter-bridge.labels.card-${state}`, state, t)}`)
      .join('; '),
  });
};

export const lockText = (lock: string, t: TFunction) => t(`matter-bridge.labels.setting-locked-${lock}`, {
  defaultValue: t('matter-bridge.labels.setting-locked-unknown'),
});

export const deviceName = (device: MatterBridgeConfigDevice, t: TFunction) => (
  device.name_generated ? t('matter-bridge.labels.device-unnamed', { tail: device.did_tail }) : device.name
);

const isNamedAfterNamelessDevice = ({
  name, name_is_device_name: asDevice, name_generated: isNameGenerated, device,
}: MatterBridgePart) => (asDevice || isNameGenerated) && device.name_generated && name.startsWith(device.name);

export const partName = (part: MatterBridgePart, t: TFunction) => (
  isNamedAfterNamelessDevice(part)
    ? `${deviceName(part.device, t)}${part.name.slice(part.device.name.length)}`
    : part.name
);

export const partMatterName = ({ name_generated: isNameGenerated, matter }: MatterBridgePart): MatterName | null => (
  !isNameGenerated && matter?.name_source === 'part' && matter.name ? matter : null
);

export const deviceMatterName = (parts: MatterBridgePart[]): MatterName | null => {
  const [first] = parts;
  if (first.device.name_generated) {
    return null;
  }
  const whole = parts.find(({ matter }) => matter?.name_source === 'device' && matter.name);
  if (whole) {
    return whole.matter;
  }
  return first.name_is_device_name ? partMatterName(first) : null;
};

export const partNameByKey = (
  parts: MatterBridgePart[], key: MatterBridgePartKey, bridgeName: string | undefined, t: TFunction,
) => {
  const part = parts.find((one) => one.key === key);
  return part ? partName(part, t) : bridgeName ?? `#${key}`;
};

const SHORT_MANUAL_CODE_LENGTH = 11;

export const groupManualCode = (code: string) => (
  code.length === SHORT_MANUAL_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4, 7)}-${code.slice(7)}` : code
);

export const partsByDevice = (parts: MatterBridgePart[]) => parts.reduce<MatterBridgePart[][]>((devices, part) => {
  const last = devices.at(-1);
  if (last && last[0].device.did === part.device.did) {
    last.push(part);
  } else {
    devices.push([part]);
  }
  return devices;
}, []);

export const isExposureOn = (device: MatterBridgeConfigDevice) => device.exposure === 'on';

export const configuratorLink = (part: MatterBridgePart, isPart = false) =>
  deviceLink(part.device.did, isPart ? part.pid : undefined);

const NO_LABEL: MatterBridgeLabel = { source: 'none', text: null };

const labelText = ({ source, text }: MatterBridgeLabel, fabric: MatterBridgeFabric, t: TFunction) => {
  switch (source) {
    case 'vendor':
      return t(`matter-bridge.labels.vendor-${fabric.vendor_id}`, { defaultValue: text });
    case 'none':
      return t('matter-bridge.labels.fabric-unlabelled', { index: fabric.index });
    default:
      return text;
  }
};

export const fabricDisplayLabel = (fabric: MatterBridgeFabric, t: TFunction) => (
  labelText(fabric.label ?? NO_LABEL, fabric, t)
);

export const openerName = (pairing: MatterBridgePairing | null, fabrics: MatterBridgeFabric[], t: TFunction) => {
  if (pairing?.opened_by !== 'fabric' || !pairing.fabric) {
    return null;
  }
  const fabric = fabrics.find(({ index }) => index === pairing.fabric?.index);
  if (!fabric?.vendor_name) {
    return null;
  }
  return t(`matter-bridge.labels.vendor-${fabric.vendor_id}`, { defaultValue: fabric.vendor_name });
};

export const fabricVendor = (fabric: MatterBridgeFabric, t: TFunction) => (
  fabric.vendor_name ?? t('matter-bridge.labels.vendor-unknown')
);

export const replacedLabelText = (fabric: MatterBridgeFabric, t: TFunction) => {
  const label = fabric.label ?? NO_LABEL;
  if (label.source !== 'local') {
    return null;
  }
  const { replaced } = label;
  return replaced.source !== 'none' ? labelText(replaced, fabric, t) : t('matter-bridge.labels.none');
};

export const fabricLabel = (fabrics: MatterBridgeFabric[], index: number, t: TFunction) => {
  const fabric = fabrics.find((one) => one.index === index);
  return fabric ? fabricDisplayLabel(fabric, t) : `#${index}`;
};

export const reasonText = (code: string, t: TFunction, fallback = code) => (
  t(`matter-bridge.labels.reason-${code}`, { defaultValue: fallback })
);

export const partReason = ({ reason_code: code, reason }: MatterBridgePart, t: TFunction) => (
  code ? reasonText(code, t, reason ?? code) : reason ?? ''
);

const unitText = (unit: string, t: TFunction) => t(`units.${unit}`, {
  defaultValue: t(`matter-bridge.units.${unit}`, { defaultValue: unit }),
});

export const readingText = ({ word, value, unit }: MatterBridgeReading, t: TFunction) => {
  const unitWords = unit === null ? '' : unitText(unit, t);
  if (word === null) {
    return [value, unitWords].filter(Boolean).join(' ');
  }
  const codes = [word, value, unit].filter((part) => part !== null).join(' ');
  return t(`matter-bridge.labels.reading-${word}`, value === null
    ? { defaultValue: codes }
    : { value, unit: unitWords, defaultValue: codes });
};

const NETWORK_CODES = new Set<string>(Object.values(MatterBridgeNetworkErrorCode));

// Calm words while the bridge says it waits for the network, the red ones once it says the wait is over.
export const isWaitingForNetwork = (code: string, serviceStatus: string): boolean => (
  code === MatterBridgeNetworkErrorCode.NoNetwork && serviceStatus === MatterBridgeServiceStatus.WaitingForNetwork
);

export const networkErrorKey = (code: string, serviceStatus: string): string => (
  isWaitingForNetwork(code, serviceStatus) ? `network-${code}-waiting` : `network-${code}`
);

const LOCK_CODES = new Set<string>(['rebuilding', 'paired', 'pairing'] satisfies MatterBridgeSettingLockReason[]);

const MATTER_TYPE_LOCK_CODES = new Set<string>(
  ['rebuilding', 'paired', 'pairing', 'not_started'] satisfies MatterBridgeMatterTypeLockCode[],
);

export const refusalText = (
  action: MatterBridgeAction, { code, error }: MatterBridgeRefusal, status: MatterBridgeStatus | null, t: TFunction,
) => {
  const head = t(`matter-bridge.labels.refused-${action}`);
  if (NETWORK_CODES.has(code)) {
    return `${head}. ${t(`matter-bridge.labels.${networkErrorKey(code, status?.service_status)}`)}.`;
  }
  if (LOCK_CODES.has(code)) {
    return `${head}. ${t(`matter-bridge.labels.setting-locked-${code}`)}`;
  }
  return `${head}: ${t(`matter-bridge.labels.refusal-${code}`, { defaultValue: error ?? code })}`;
};

const DETAILS_LINES = 'h4, h5, .matterBridge-fact, .matterBridge-detailsNote, .matterBridge-detailsAdvice';

const wordsOf = (node: Node, isInside = false): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent.trim();
  }
  const words = [...node.childNodes].map((child) => wordsOf(child, true)).filter(Boolean).join(' ');
  return isInside && words && (node as Element).matches('.matterBridge-detailsNote') ? `(${words})` : words;
};

export const detailsText = (title: string, details: HTMLElement) => {
  const lines = [...details.querySelectorAll<HTMLElement>(DETAILS_LINES)]
    .filter((line) => !line.parentElement.closest(DETAILS_LINES) && !line.closest('[data-nocopy]'))
    .map((line) => {
      if (line.matches('.matterBridge-fact')) {
        return `${wordsOf(line.querySelector('dt'))}: ${wordsOf(line.querySelector('dd'))}`;
      }
      return line.matches('h4') ? `\n${wordsOf(line)}` : wordsOf(line);
    });
  return [title, ...lines].join('\n');
};

export const matterIdHex = (id: number) => `0x${id.toString(16).toUpperCase().padStart(4, '0')}`;

export const deviceTypeText = (type: MatterBridgeDeviceType) => `${type.name} (${matterIdHex(type.id)})`;

export const deviceTypesText = (types: MatterBridgeDeviceType[]) => types.map(deviceTypeText).join(' + ');

export const matterTypeLockText = (code: MatterBridgeMatterTypeLockCode, t: TFunction) => t(
  `matter-bridge.labels.matter-type-locked-${code}`,
  { defaultValue: t('matter-bridge.labels.matter-type-locked-unknown') },
);

export const matterTypeRefusalText = ({ code, error }: MatterBridgeRefusal, t: TFunction) => {
  const head = t('matter-bridge.labels.refused-matter-type');
  if (MATTER_TYPE_LOCK_CODES.has(code)) {
    return `${head}. ${matterTypeLockText(code as MatterBridgeMatterTypeLockCode, t)}`;
  }
  if (NETWORK_CODES.has(code)) {
    return `${head}. ${t(`matter-bridge.labels.network-${code}`)}.`;
  }
  return `${head}: ${t(`matter-bridge.labels.refusal-${code}`, { defaultValue: error ?? code })}`;
};

export const roleSaysKey = (role: MatterBridgeControllerRole, isDated: boolean) => {
  const key = `role-says-${role === 'paired_alone' ? 'paired' : role.replace(/_/g, '-')}`;
  return (role === 'works' || role === 'silent' || role === 'idle' || isDated) ? key : `${key}-undated`;
};

export const timeLeft = (closesAt: number, now: number) => {
  const seconds = Math.max(0, Math.round((closesAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
