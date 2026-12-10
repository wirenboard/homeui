import i18next from 'i18next';
import { NOW } from '@/stores/matter-bridge/fixtures';
import {
  YANDEX, keyOf, makeFabric, makeNotGivenPart, makePart, shortIdOf, tailOf,
} from './fixtures';
import {
  fabricDisplayLabel, groupManualCode, inPageLanguage, openerName, partName, partNameByKey, partReason,
  partsByDevice, replacedLabelText, timeLeft,
} from './utils';

// A real i18next: a key with no words falls back to its default value, as it does on the page.
const i18n = i18next.createInstance();
void i18n.init({
  lng: 'ru',
  initAsync: false,
  resources: {
    ru: {
      translation: {
        'matter-bridge': {
          labels: {
            'device-unnamed': 'Устройство {{- tail}}',
            'vendor-4911': 'Яндекс',
            'fabric-unlabelled': 'Фабрика №{{index}}',
            none: 'нет',
            'reason-silent': 'контрол молчит',
          },
        },
      },
    },
  },
});
const t = i18n.getFixedT('ru');

const NAMELESS = { name: `Device ${tailOf(15)}`, derived: true };

describe('inPageLanguage', () => {
  it.each([
    { language: 'ru', said: 'Переподключите' },
    { language: 'en', said: 'Reconnect it' },
  ])('returns $said for the page in $language', ({ language, said }) => {
    expect(inPageLanguage({ ru: 'Переподключите', en: 'Reconnect it' }, language)).toBe(said);
  });
});

describe('groupManualCode', () => {
  it.each([
    { code: '23331712339', grouped: '2333-171-2339' },
    // A longer code carries a vendor and a product, and the apps group it otherwise.
    { code: '641286075300001000016', grouped: '641286075300001000016' },
  ])('groups $code as $grouped', ({ code, grouped }) => {
    expect(groupManualCode(code)).toBe(grouped);
  });
});

describe('partName', () => {
  it.each([
    {
      part: makePart(15, 1, { name: `Device ${tailOf(15)}`, as_device: true, device: NAMELESS }),
      name: `Устройство ${tailOf(15)}`,
    },
    {
      part: makePart(15, 2, { name: `Device ${tailOf(15)} 2`, derived: true, device: NAMELESS }),
      name: `Устройство ${tailOf(15)} 2`,
    },
    { part: makePart(15, 3, { name: 'У двери', device: NAMELESS }), name: 'У двери' },
  ])('returns $name as the name of the part', ({ part, name }) => {
    expect(partName(part, t)).toBe(name);
  });
});

describe('partNameByKey', () => {
  it.each([
    { key: keyOf(99, 1), bridgeName: `#${shortIdOf(99, 1)}`, name: `#${shortIdOf(99, 1)}` },
    { key: keyOf(99, 12), bridgeName: undefined, name: `#${keyOf(99, 12)}` },
  ])('returns $name for a part missing from the list', ({ key, bridgeName, name }) => {
    expect(partNameByKey([makePart(15, 2)], key, bridgeName, t)).toBe(name);
  });
});

describe('timeLeft', () => {
  it.each([
    { ahead: 64_000, left: '1:04' },
    // The clock runs out before the bridge says the window is gone: a countdown below zero would read as a fault.
    { ahead: -59_000, left: '0:00' },
  ])('returns $left for $ahead ms ahead', ({ ahead, left }) => {
    expect(timeLeft(NOW + ahead, NOW)).toBe(left);
  });
});

describe('fabricDisplayLabel', () => {
  it.each([
    { vendor: YANDEX, label: { source: 'vendor', text: 'Yandex' }, name: 'Яндекс' },
    { vendor: 0x115F, label: { source: 'vendor', text: 'Aqara' }, name: 'Aqara' },
    { vendor: 0xFFF1, label: { source: 'none', text: null }, name: 'Фабрика №7' },
    { vendor: 0xFFF1, label: undefined, name: 'Фабрика №7' },
  ] as const)('returns $name for the label $label', ({ vendor, label, name }) => {
    expect(fabricDisplayLabel(makeFabric(7, '', { vendor_id: vendor, label }), t)).toBe(name);
  });
});

describe('openerName', () => {
  const byApp = { opened_by: 'app', app: { index: 2 }, closes_at: null } as const;

  it.each([
    {
      what: 'the vendor in the words of the page',
      fabric: { vendor_id: YANDEX, vendor_name: 'Yandex' },
      name: 'Яндекс',
    },
    {
      what: 'the vendor as the bridge names it',
      fabric: { vendor_id: 0x1349, vendor_name: 'Apple Home' },
      name: 'Apple Home',
    },
    {
      what: 'nothing for a vendor the bridge does not know, though the fabric has a label',
      fabric: { vendor_id: 0xABCD, vendor_name: null, label: { source: 'none', text: null } },
      name: null,
    },
  ] as const)('names $what', ({ fabric, name }) => {
    expect(openerName(byApp, [makeFabric(2, '', fabric)], t)).toBe(name);
  });

  it('names nothing for the window of this page', () => {
    expect(openerName({ opened_by: 'page', closes_at: NOW }, [makeFabric(2, '')], t)).toBeNull();
  });
});

describe('replacedLabelText', () => {
  it.each([
    { label: { source: 'local', text: 'Hall', replaced: { source: 'vendor', text: 'Yandex' } }, text: 'Яндекс' },
    { label: { source: 'local', text: 'Hall', replaced: { source: 'none', text: null } }, text: 'нет' },
    { label: { source: 'admin', text: 'Home' }, text: null },
  ] as const)('returns $text as the label that a label typed here replaced', ({ label, text }) => {
    expect(replacedLabelText(makeFabric(7, '', { vendor_id: YANDEX, label }), t)).toBe(text);
  });
});

describe('partReason', () => {
  it.each([
    { code: 'silent', reason: 'the control said nothing yet', text: 'контрол молчит' },
    { code: 'new_code', reason: 'something new', text: 'something new' },
    { code: 'new_code', reason: null, text: 'new_code' },
    { code: null, reason: 'something new', text: 'something new' },
    { code: null, reason: null, text: '' },
  ])('returns "$text" for the code $code and the reason $reason', ({ code, reason, text }) => {
    expect(partReason(makeNotGivenPart(20, code, 'off', { reason }), t)).toBe(text);
  });
});

describe('partsByDevice', () => {
  it('gathers the parts of each device in the order the bridge gave them', () => {
    const parts = [makePart(1, 1), makePart(1, 2), makePart(2, 1), makePart(3, 1), makePart(3, 4)];

    expect(partsByDevice(parts).map((device) => device.map(({ key }) => key))).toEqual([
      [keyOf(1, 1), keyOf(1, 2)], [keyOf(2, 1)], [keyOf(3, 1), keyOf(3, 4)],
    ]);
  });
});
