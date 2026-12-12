import { type TFunction } from 'i18next';
import { getLanguage } from '@/i18n/languages';
import { deviceLink } from '@/pages/integrations/device-configurator/device-link';
import {
  type MatterBridgeAction, type MatterBridgeAnswer, type MatterBridgeConfigDevice, type MatterBridgeControllerRole,
  type MatterBridgeDeviceType, type MatterBridgeFabric, type MatterBridgeLabel, MatterBridgeNetworkErrorCode,
  type MatterBridgeOutcome, type MatterBridgePairing, type MatterBridgePart, type MatterBridgePartKey,
  type MatterBridgeReading, type MatterBridgeRefusal, type MatterBridgeSettingLockReason, type MatterBridgeStatus,
  type MatterBridgeWords,
} from '@/stores/matter-bridge/types';

// The bridge speaks Russian and English; any other language of the build gets English.
export const inPageLanguage = (words: MatterBridgeWords, language: string) => (
  words[getLanguage(language).code as keyof MatterBridgeWords] ?? words.en
);

export const STATUS_OF_ANSWER: Record<MatterBridgeAnswer, MatterBridgeOutcome> = {
  yes: 'ok', no: 'error', wildcard: 'off', none: 'off',
};

/** A word of the page by a code of the bridge; a code it has no word for is a newer bridge: "unknown (<code>)". */
export const bridgeWord = (key: string, code: string, t: TFunction, options: Record<string, unknown> = {}) => (
  t(key, { ...options, defaultValue: t('matter-bridge.labels.unknown-value', { value: code }) })
);

/** Why a setting cannot be changed; a reason of a newer bridge is said as the plain "not yet". */
export const lockText = (lock: string, t: TFunction) => t(`matter-bridge.labels.setting-locked-${lock}`, {
  defaultValue: t('matter-bridge.labels.setting-locked-unknown'),
});

export const deviceName = (device: MatterBridgeConfigDevice, t: TFunction) => (
  device.derived ? t('matter-bridge.labels.device-unnamed', { tail: device.tail }) : device.name
);

const isNamedAfterNamelessDevice = ({
  name, as_device: asDevice, derived, device,
}: MatterBridgePart) => (asDevice || derived) && device.derived && name.startsWith(device.name);

export const partName = (part: MatterBridgePart, t: TFunction) => (
  isNamedAfterNamelessDevice(part)
    ? `${deviceName(part.device, t)}${part.name.slice(part.device.name.length)}`
    : part.name
);

/** What the apps get as the part's own name, as the bridge cut it; null where the page names it itself. */
export const partMatterName = ({ derived, matter }: MatterBridgePart) => (
  !derived && matter?.name_of === 'part' && matter.name ? matter : null
);

/**
 * What the apps get as the device's name: the name of a device exposed whole, or of its first part named as the device.
 * Null for a device the bridge named: the page names it in its own words.
 */
export const deviceMatterName = (parts: MatterBridgePart[]) => {
  const [first] = parts;
  if (first.device.derived) {
    return null;
  }
  const whole = parts.find(({ matter }) => matter?.name_of === 'device' && matter.name);
  if (whole) {
    return whole.matter;
  }
  return first.as_device ? partMatterName(first) : null;
};

/** A key not in the list is shown whole: the page does not cut it the way the bridge would. */
export const partNameByKey = (
  parts: MatterBridgePart[], key: MatterBridgePartKey, bridgeName: string | undefined, t: TFunction,
) => {
  const part = parts.find((one) => one.key === key);
  return part ? partName(part, t) : bridgeName ?? `#${key}`;
};

const SHORT_MANUAL_CODE_LENGTH = 11;

/** A longer code, with vendor and product ids, is grouped otherwise and left alone. */
export const groupManualCode = (code: string) => (
  code.length === SHORT_MANUAL_CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4, 7)}-${code.slice(7)}` : code
);

/** Parts in the bridge's order, gathered by device: the bridge keeps the parts of one device together. */
export const partsByDevice = (parts: MatterBridgePart[]) => parts.reduce<MatterBridgePart[][]>((devices, part) => {
  const last = devices.at(-1);
  if (last && last[0].device.did === part.device.did) {
    last.push(part);
  } else {
    devices.push([part]);
  }
  return devices;
}, []);

/** The page shows only the devices whose exposure is on; the bridge sends the parts of every device. */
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

/** By vendor name: "Fabric #2" does not read as an app. Null for our window or an unknown vendor. */
export const openerName = (pairing: MatterBridgePairing | null, fabrics: MatterBridgeFabric[], t: TFunction) => {
  if (pairing?.opened_by !== 'app' || !pairing.app) {
    return null;
  }
  const fabric = fabrics.find(({ index }) => index === pairing.app?.index);
  if (!fabric?.vendor_name) {
    return null;
  }
  return t(`matter-bridge.labels.vendor-${fabric.vendor_id}`, { defaultValue: fabric.vendor_name });
};

/** The number of an unknown vendor is for the details: in the row it says nothing to a person. */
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

export const appLabel = (fabrics: MatterBridgeFabric[], index: number, t: TFunction) => {
  const fabric = fabrics.find((one) => one.index === index);
  return fabric ? fabricDisplayLabel(fabric, t) : `#${index}`;
};

/** A code this page has no words for is a newer bridge: then what the bridge said is better than nothing. */
export const reasonText = (code: string, t: TFunction, fallback = code) => (
  t(`matter-bridge.labels.reason-${code}`, { defaultValue: fallback })
);

export const partReason = ({ reason_code: code, reason }: MatterBridgePart, t: TFunction) => (
  code ? reasonText(code, t, reason ?? code) : reason ?? ''
);

/** The shared units of homeui first; the few they lack are the page's own. */
const unitText = (unit: string, t: TFunction) => t(`units.${unit}`, {
  defaultValue: t(`matter-bridge.units.${unit}`, { defaultValue: unit }),
});

/**
 * A word by its key, given the number and its unit if there is one; with no word, the number and its unit.
 * A word this page has no key for is a newer bridge: said in its codes, as the bridge says it.
 */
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

// The codes of a lock of the structure: a request is refused for the same reasons a setting is locked.
const LOCK_CODES = new Set<string>(['remaking', 'paired', 'pairing'] satisfies MatterBridgeSettingLockReason[]);

/**
 * "<action> failed: <reason>". A code of network_error or of a lock is said in the words the page has for it,
 * a sentence each; a code with no words of the page, by the bridge's own phrase.
 */
export const refusalText = (
  action: MatterBridgeAction, { code, error }: MatterBridgeRefusal, status: MatterBridgeStatus | null, t: TFunction,
) => {
  const head = t(`matter-bridge.labels.refused-${action}`);
  if (NETWORK_CODES.has(code)) {
    return `${head}. ${t(`matter-bridge.labels.network-${code}`, { path: status?.device_metadata_error?.path ?? '' })}`;
  }
  if (LOCK_CODES.has(code)) {
    return `${head}. ${t(`matter-bridge.labels.setting-locked-${code}`)}`;
  }
  return `${head}: ${t(`matter-bridge.labels.refusal-${code}`, { defaultValue: error ?? code })}`;
};

const DETAILS_LINES = 'h4, h5, .matterBridge-fact, .matterBridge-detailsNote, .matterBridge-detailsAdvice';

/** A remark inside stands under its value on the screen: in a line of text it goes into brackets. */
const wordsOf = (node: Node, isInside = false): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent.trim();
  }
  const words = [...node.childNodes].map((child) => wordsOf(child, true)).filter(Boolean).join(' ');
  return isInside && words && (node as Element).matches('.matterBridge-detailsNote') ? `(${words})` : words;
};

/**
 * Read from what is drawn, so the copy says what the page says; data-nocopy marks what is left out, and a hidden
 * element is what only the copy says.
 */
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

export const roleSaysKey = (role: MatterBridgeControllerRole, isDated: boolean) => {
  const key = `role-says-${role === 'paired_alone' ? 'paired' : role.replace(/_/g, '-')}`;
  return (role === 'works' || role === 'silent' || role === 'idle' || isDated) ? key : `${key}-undated`;
};

/** 0:00 once over: the clock runs out a moment before the bridge says the window is gone. */
export const timeLeft = (closesAt: number, now: number) => {
  const seconds = Math.max(0, Math.round((closesAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
