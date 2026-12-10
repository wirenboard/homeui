import { type TFunction } from 'i18next';
import { getLanguage } from '@/i18n/languages';
import { deviceLink } from '@/pages/integrations/device-configurator/device-link';
import type {
  MatterBridgeAnswer, MatterBridgeConfigDevice, MatterBridgeControllerRole, MatterBridgeDeviceType, MatterBridgeFabric,
  MatterBridgeLabel, MatterBridgeOutcome, MatterBridgePairing, MatterBridgePart, MatterBridgePartKey, MatterBridgeWords,
} from '@/stores/matter-bridge';

// The file of the switches "give to Matter" cannot be read, and there is no last good one.
export const DEVICE_METADATA_UNREAD = 'device_metadata_unread';

// The bridge speaks Russian and English; any other language of the build gets English.
export const inPageLanguage = (words: MatterBridgeWords, language: string) => (
  words[getLanguage(language).code as keyof MatterBridgeWords] ?? words.en
);

export const STATUS_OF_ANSWER: Record<MatterBridgeAnswer, MatterBridgeOutcome> = {
  yes: 'ok', no: 'error', wildcard: 'off', none: 'off',
};

export const deviceName = (device: MatterBridgeConfigDevice, t: TFunction) => (
  device.derived ? t('matter-bridge.labels.device-unnamed', { tail: device.tail }) : device.name
);

/** A name the bridge made after a device with no name gets the page's words for that device. */
export const partName = ({
  name, as_device: asDevice, derived, device,
}: MatterBridgePart, t: TFunction) => (
  (asDevice || derived) && device.derived && name.startsWith(device.name)
    ? `${deviceName(device, t)}${name.slice(device.name.length)}`
    : name
);

/** A key not in the list is shown whole: the page does not cut it the way the bridge would. */
export const partNameByKey = (
  parts: MatterBridgePart[], key: MatterBridgePartKey, bridgeName: string | undefined, t: TFunction,
) => {
  const part = parts.find((one) => one.key === key);
  return part ? partName(part, t) : bridgeName ?? `#${key}`;
};

/** A longer code, with vendor and product ids, is grouped otherwise and left alone. */
export const groupManualCode = (code: string) => (
  code.length === 11 ? `${code.slice(0, 4)}-${code.slice(4, 7)}-${code.slice(7)}` : code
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

// The address of the device of a part in the configurator, or of the part itself.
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

/**
 * The app that opened a window over Matter, by the name of its vendor: a label such as "Fabric #2"
 * does not read as the name of an app. Null for our own window and for a vendor the bridge does not know.
 */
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

export const fabricVendor = (fabric: MatterBridgeFabric) => fabric.vendor_name ?? vendorHex(fabric.vendor_id);

export const replacedLabelText = (fabric: MatterBridgeFabric, t: TFunction) => {
  const { source, replaced } = fabric.label ?? NO_LABEL;
  if (source !== 'local') {
    return null;
  }
  return replaced && replaced.source !== 'none' ? labelText(replaced, fabric, t) : t('matter-bridge.labels.none');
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

const DETAILS_LINES = 'h4, h5, .matterBridge-fact, .matterBridge-detailsNote, .matterBridge-detailsAdvice';

/** A remark inside stands under its value on the screen: in a line of text it goes into brackets. */
const wordsOf = (node: Node, isInside = false): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent.trim();
  }
  const words = [...node.childNodes].map((child) => wordsOf(child, true)).filter(Boolean).join(' ');
  return isInside && words && (node as Element).matches('.matterBridge-detailsNote') ? `(${words})` : words;
};

/** Read from what is drawn, so the copy says what the page says; data-nocopy marks what is left out. */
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

export const vendorHex = (vendorId: number) => `0x${vendorId.toString(16).toUpperCase().padStart(4, '0')}`;

// Numbers of Matter are written alike: a device type as a vendor.
export const deviceTypeText = (type: MatterBridgeDeviceType) => `${type.name} (${vendorHex(type.id)})`;

export const roleSaysKey = (role: MatterBridgeControllerRole, isDated: boolean) => {
  const key = `role-says-${role === 'paired_alone' ? 'paired' : role.replace(/_/g, '-')}`;
  return (role === 'works' || role === 'silent' || role === 'idle' || isDated) ? key : `${key}-undated`;
};

/** 0:00 once over: the clock runs out a moment before the bridge says the window is gone. */
export const timeLeft = (closesAt: number, now: number) => {
  const seconds = Math.max(0, Math.round((closesAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
