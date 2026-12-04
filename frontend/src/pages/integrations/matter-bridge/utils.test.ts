import i18next from 'i18next';
import { NOW } from '@/stores/matter-bridge/fixtures';
import {
  YANDEX, didOf, keyOf, makeFabric, makeNotGivenPart, makePart, shortIdOf, tailOf,
} from './fixtures';
import {
  configuratorSelection, deviceName, fabricDisplayLabel, groupManualCode, partName, partNameByKey, partReason,
  replacedLabelText, timeLeft, vendorHex,
} from './utils';

// The pure functions of the page, one table each, with a real i18next: a key without words falls back as it does there.

// Used by several groups below: the only words these functions look up.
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

// Used by several groups below: a device with no name, which the bridge calls in English.
const NAMELESS = { name: `Device ${tailOf(15)}`, derived: true };

describe('groupManualCode', () => {
  it.each([
    ['the short code of eleven digits', '23331712339', '2333-171-2339'],
    // Grouped otherwise by the apps: a code that carries a vendor and a product.
    ['a longer code', '641286075300001000016', '641286075300001000016'],
    ['no code', '', ''],
  ])('groups %s as the apps print it', (_what, code, shown) => {
    expect(groupManualCode(code)).toBe(shown);
  });
});

it('selects the device card in the configurator from any of its parts', () => {
  expect([configuratorSelection(makePart(12, 1)), configuratorSelection(makePart(12, 2))])
    .toEqual([{ id: `did:${didOf(12)}` }, { id: `did:${didOf(12)}` }]);
});

describe('deviceName and partName', () => {
  it.each([
    ['a device with no name, by its tail', makePart(15, 1, { device: NAMELESS }), `Устройство ${tailOf(15)}`],
    ['a named device by its name', makePart(12, 1, { device: { name: 'Климат' } }), 'Климат'],
  ])('says %s', (_what, part, name) => {
    expect(deviceName(part.device, t)).toBe(name);
  });

  it.each([
    [
      'the first part of a device with no name',
      makePart(15, 1, { name: `Device ${tailOf(15)}`, as_device: true, device: NAMELESS }),
      `Устройство ${tailOf(15)}`,
    ],
    [
      'the next part of it, its number kept',
      makePart(15, 2, { name: `Device ${tailOf(15)} 2`, derived: true, device: NAMELESS }),
      `Устройство ${tailOf(15)} 2`,
    ],
    [
      'the first part of a named device',
      makePart(12, 1, { name: 'Климат', as_device: true, device: { name: 'Климат' } }),
      'Климат',
    ],
    [
      'the next part of a named device',
      makePart(16, 2, { name: 'Тройная розетка 2', derived: true, device: { name: 'Тройная розетка' } }),
      'Тройная розетка 2',
    ],
    ['a part with a name of its own', makePart(15, 2, { name: 'У двери', device: NAMELESS }), 'У двери'],
  ])('calls %s in the words of the page', (_what, part, name) => {
    expect(partName(part, t)).toBe(name);
  });
});

describe('partNameByKey', () => {
  const PARTS = [
    makePart(15, 2, { name: `Device ${tailOf(15)} 2`, derived: true, device: NAMELESS }),
    makePart(16, 2, { name: 'Тройная розетка 2', derived: true, device: { name: 'Тройная розетка' } }),
  ];

  it.each([
    ['as its row, a part of a nameless device', keyOf(15, 2), `Device ${tailOf(15)} 2`, `Устройство ${tailOf(15)} 2`],
    ['as its row, a named part', keyOf(16, 2), 'Тройная розетка 2', 'Тройная розетка 2'],
    ['by the name of the bridge, a part not in the list', keyOf(99, 1), `#${shortIdOf(99, 1)}`, `#${shortIdOf(99, 1)}`],
    ['by its whole key, a part nobody named', keyOf(99, 12), undefined, `#${keyOf(99, 12)}`],
  ])('names a part in the details of a fabric %s', (_how, key, bridgeName, name) => {
    expect(partNameByKey(PARTS, key, bridgeName, t)).toBe(name);
  });
});

describe('timeLeft', () => {
  it.each([
    ['fifteen minutes', 900_000, '15:00'],
    ['a minute and four seconds', 64_000, '1:04'],
    ['four seconds', 4000, '0:04'],
    // The clock runs out before the bridge says the window is gone: a countdown below zero would read as a fault.
    ['a time already over, as zero', -59_000, '0:00'],
  ])('counts down %s in minutes and seconds', (_what, ahead, left) => {
    expect(timeLeft(NOW + ahead, NOW)).toBe(left);
  });
});

describe('vendorHex', () => {
  it.each([
    [YANDEX, '0x132F'],
    [1, '0x0001'],
    [0xFFF1, '0xFFF1'],
  ])('writes vendor %i in padded upper-case hex, as Matter documents do', (vendor, written) => {
    expect(vendorHex(vendor)).toBe(written);
  });
});

describe('fabricDisplayLabel', () => {
  // Typed on this controller in place of the label the app gave.
  const TYPED_HERE = { source: 'local', text: 'Hall', replaced: { source: 'admin', text: 'Home' } } as const;

  it.each([
    ['the label the app gave', 0xFFF1, { source: 'admin', text: 'Home' }, 'Home'],
    ['the label typed here', 0xFFF1, TYPED_HERE, 'Hall'],
    ['the vendor the page has a word for', YANDEX, { source: 'vendor', text: 'Yandex' }, 'Яндекс'],
    ['the vendor the page has no word for, as the bridge', 0x115F, { source: 'vendor', text: 'Aqara' }, 'Aqara'],
    ['a fabric that offers nothing, by its number', 0xFFF1, { source: 'none', text: null }, 'Фабрика №7'],
    ['a fabric the bridge sent no label for, by its number', 0xFFF1, undefined, 'Фабрика №7'],
  ] as const)('names a fabric by %s', (_by, vendor, label, name) => {
    expect(fabricDisplayLabel(makeFabric(7, '', { vendor_id: vendor, label }), t)).toBe(name);
  });
});

describe('replacedLabelText', () => {
  it.each([
    ['the label of the app', { source: 'admin', text: 'Home' }, 'Home'],
    ['the vendor, in the word of the page', { source: 'vendor', text: 'Yandex' }, 'Яндекс'],
    ['that the app gave none', { source: 'none', text: null }, 'нет'],
  ] as const)('says that a label typed here replaced %s', (_what, replaced, said) => {
    const fabric = makeFabric(7, '', { vendor_id: YANDEX, label: { source: 'local', text: 'Hall', replaced } });

    expect(replacedLabelText(fabric, t)).toBe(said);
  });

  it('says nothing replaced where no label was typed here', () => {
    expect(replacedLabelText(makeFabric(7, 'Home'), t)).toBeNull();
  });
});

describe('partReason', () => {
  it.each([
    ['the phrase of the page for a code it knows', 'silent', 'the control said nothing yet', 'контрол молчит'],
    ['the sentence of the bridge for a code it does not', 'new_code', 'something new', 'something new'],
    ['the code itself when the bridge said no sentence', 'new_code', null, 'new_code'],
    ['the sentence of the bridge when there is no code', null, 'something new', 'something new'],
    ['nothing when there is neither', null, null, ''],
  ])('says why a part is not given: %s', (_what, code, reason, said) => {
    expect(partReason(makeNotGivenPart(20, code, 'off', { reason }), t)).toBe(said);
  });
});
