import { type TFunction } from 'i18next';
import type { Selection } from '@/stores/configurator';
import type {
  MatterBridgeAnswer, MatterBridgeConfigDevice, MatterControllerRole, MatterFabric, MatterLabel, MatterBridgeOutcome,
  MatterBridgePart, MatterBridgePartKey, MatterBridgeWords,
} from '@/stores/matter-bridge';

/** Words the bridge said itself, in the language of the page. */
export const said = (words: MatterBridgeWords, language: string) => (language === 'ru' ? words.ru : words.en);

/** An app that did not take a part is a problem, one that cannot be asked now has nothing to say. */
export const STATUS_OF_ANSWER: Record<MatterBridgeAnswer, MatterBridgeOutcome> = {
  yes: 'ok', no: 'error', unknown: 'off',
};

/** A device with no name is "Device c81f12f95580" in the words of the page; the bridge says it in English. */
export const deviceName = (device: MatterBridgeConfigDevice, t: TFunction) => (
  device.derived ? t('matter-bridge.labels.device-unnamed', { tail: device.tail }) : device.name
);

/**
 * A part with no name of its own is called by the bridge after its device - as it (`as_device`)
 * or with its number after it (`derived`) - and the name of a device with none is said here in
 * the words of the page.
 */
export const partName = ({
  name, as_device: asDevice, derived, device,
}: MatterBridgePart, t: TFunction) => (
  (asDevice || derived) && device.derived && name.startsWith(device.name)
    ? `${deviceName(device, t)}${name.slice(device.name.length)}`
    : name
);

/**
 * A part a fabric speaks of, called as its row in the list of devices calls it. The name the
 * bridge sent is for a key the list does not hold; without one the key is said whole, the page
 * does not cut it the way the bridge would.
 */
export const partNameByKey = (
  parts: MatterBridgePart[], key: MatterBridgePartKey, bridgeName: string | undefined, t: TFunction,
) => {
  const part = parts.find((one) => one.key === key);
  return part ? partName(part, t) : bridgeName ?? `#${key}`;
};

/**
 * Grouped the way the smart home apps print it. Eleven digits is the short code; a code that
 * carries a vendor and a product id is grouped differently, so it is left alone.
 */
export const groupManualCode = (code: string) => (
  code.length === 11 ? `${code.slice(0, 4)}-${code.slice(4, 7)}-${code.slice(7)}` : code
);

/**
 * The rule is the configurator's own, so it is applied here and not in the bridge, whose wire
 * format would then hold a detail of somebody else's page.
 */
export const configuratorSelection = ({ device }: MatterBridgePart): Selection => ({ id: `did:${device.did}` });

const NO_LABEL: MatterLabel = { source: 'none', text: null };

/**
 * The number of a fabric that offers nothing stays visible, or two unlabelled fabrics are two
 * identical rows.
 */
const labelText = ({ source, text }: MatterLabel, fabric: MatterFabric, t: TFunction) => {
  switch (source) {
    case 'vendor':
      return t(`matter-bridge.labels.vendor-${fabric.vendor_id}`, { defaultValue: text });
    case 'none':
      return t('matter-bridge.labels.fabric-unlabelled', { index: fabric.index });
    default:
      return text;
  }
};

export const fabricDisplayLabel = (fabric: MatterFabric, t: TFunction) => (
  labelText(fabric.label ?? NO_LABEL, fabric, t)
);

/**
 * Always the vendor, also under a fabric that is named by its vendor: the name above may be a
 * word of this page ("Яндекс"), the line under it is what the vendor is called in the list of the standard.
 */
export const fabricVendor = (fabric: MatterFabric) => fabric.vendor_name ?? vendorHex(fabric.vendor_id);

/** The label the app gave a fabric, where one typed on this controller stands instead of it. */
export const replacedLabelText = (fabric: MatterFabric, t: TFunction) => {
  const { source, replaced } = fabric.label ?? NO_LABEL;
  if (source !== 'local') {
    return null;
  }
  return replaced && replaced.source !== 'none' ? labelText(replaced, fabric, t) : t('matter-bridge.labels.none');
};

export const appLabel = (fabrics: MatterFabric[], index: number, t: TFunction) => {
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

/**
 * Read from what is drawn, so the copy says what the page says and nothing else. What is marked
 * data-nocopy is a control of the page, and is left out.
 */
export const detailsText = (title: string, details: HTMLElement) => {
  const lines = [...details.querySelectorAll<HTMLElement>(DETAILS_LINES)]
    .filter((line) => !line.parentElement.closest(DETAILS_LINES) && !line.closest('[data-nocopy]'))
    .map((line) => {
      if (line.matches('.matterBridge-fact')) {
        return `${wordsOf(line.querySelector('dt'))}: ${wordsOf(line.querySelector('dd'))}`;
      }
      // A section starts after an empty line.
      return line.matches('h4') ? `\n${wordsOf(line)}` : wordsOf(line);
    });
  return [title, ...lines].join('\n');
};

/** Decimal 4911 and 0x132F are the same number, but only the second one can be searched for. */
export const vendorHex = (vendorId: number) => `0x${vendorId.toString(16).toUpperCase().padStart(4, '0')}`;

/** A pairing with no date kept has its own wording. */
export const roleSaysKey = (role: MatterControllerRole, isDated: boolean) => {
  const key = {
    works: 'role-says-works',
    works_paired: 'role-says-works-paired',
    paired: 'role-says-paired',
    paired_alone: 'role-says-paired',
    silent: 'role-says-silent',
    idle: 'role-says-idle',
  }[role];
  return (role === 'works' || role === 'silent' || role === 'idle' || isDated) ? key : `${key}-undated`;
};

/**
 * As m:ss. A window that is already over reads 0:00: the moment the clock runs out and the
 * moment the bridge says the window is gone are not the same.
 */
export const timeLeft = (closesAt: number, now: number) => {
  const seconds = Math.max(0, Math.round((closesAt - now) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
