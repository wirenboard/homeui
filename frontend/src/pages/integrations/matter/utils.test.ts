import { type TFunction } from 'i18next';
import type { MatterFabric } from '@/stores/matter';
import {
  CLIMATE_HUMIDITY, CLIMATE_TEMPERATURE, DEVICES, NAMELESS_SOCKET, NAMELESS_SOCKET_SECOND, TRIPLE_SECOND,
  didOf, keyOf, tagOf,
} from './fixtures';
import {
  cardName, configuratorSelection, fabricDisplayLabel, groupManualCode, partName, partNameByKey, replacedLabelText,
  timeLeft, vendorHex,
} from './utils';

describe('groupManualCode', () => {
  it('groups the short code the way the apps print it', () => {
    expect(groupManualCode('23331712339')).toBe('2333-171-2339');
  });

  it('leaves a code of another length alone', () => {
    // A code that carries a vendor and a product id is longer and grouped differently,
    // so splitting it by this rule would print it wrong.
    expect(groupManualCode('641286075300001000016')).toBe('641286075300001000016');
    expect(groupManualCode('')).toBe('');
  });
});

describe('configuratorSelection', () => {
  it('is the card of the device of the part, by the number of the device as the configurator keys it', () => {
    expect(configuratorSelection(CLIMATE_TEMPERATURE)).toEqual({ id: `did:${didOf(12)}` });
  });

  it('is the same card for every part of one device', () => {
    expect(configuratorSelection(CLIMATE_HUMIDITY)).toEqual({ id: `did:${didOf(12)}` });
  });
});

describe('cardName and partName, a device with no name', () => {
  const t = ((key: string, params?: { tag: string }) => `${key}:${params?.tag}`) as unknown as TFunction;

  it('says a device with no name in the words of the page, by the tag the bridge cut from its did', () => {
    expect(cardName(NAMELESS_SOCKET.card, t)).toBe(`matter.labels.device-unnamed:${tagOf(15)}`);
    expect(cardName(CLIMATE_TEMPERATURE.card, t)).toBe('Климат в гостиной');
  });

  it('says a part with no name of its own after its device, the place of the part kept', () => {
    expect(partName(NAMELESS_SOCKET, t)).toBe(`matter.labels.device-unnamed:${tagOf(15)}`);
    expect(partName(NAMELESS_SOCKET_SECOND, t)).toBe(`matter.labels.device-unnamed:${tagOf(15)} 2`);
  });

  it('leaves the name the bridge said for a part of a named device and for a part with a name', () => {
    expect(partName(CLIMATE_TEMPERATURE, t)).toBe('Климат в гостиной');
    expect(partName(TRIPLE_SECOND, t)).toBe('Тройная розетка 2');
    expect(partName({ ...NAMELESS_SOCKET, name: 'Socket', unnamed: false }, t)).toBe('Socket');
  });

  it('calls a part named by its key as its row does, and one the list has not by the name of the bridge', () => {
    expect(partNameByKey(DEVICES.list, keyOf(15, 2), NAMELESS_SOCKET_SECOND.name, t))
      .toBe(`matter.labels.device-unnamed:${tagOf(15)} 2`);
    expect(partNameByKey(DEVICES.list, keyOf(16, 2), 'Тройная розетка 2', t)).toBe('Тройная розетка 2');
    expect(partNameByKey(DEVICES.list, keyOf(99, 1), `#${tagOf(99, 1)}`, t)).toBe(`#${tagOf(99, 1)}`);
  });

  it('cuts the key of a part nobody named to the tail of its did and the part, not a line of sixty', () => {
    expect(partNameByKey([], 'c57426fe-261203144000-4d914145-f5d9-4ad9-b366-c81f12f95580/12', undefined, t))
      .toBe('#c81f12f95580/12');
  });
});

describe('timeLeft', () => {
  it('counts down in minutes and seconds', () => {
    expect(timeLeft(1000 * 905, 1000 * 5)).toBe('15:00');
    expect(timeLeft(1000 * 69, 1000 * 5)).toBe('1:04');
    expect(timeLeft(1000 * 9, 1000 * 5)).toBe('0:04');
  });

  it('reads zero for a window whose time is up', () => {
    // The page polls every few seconds, so the clock runs out before the bridge says
    // the window is gone. A negative countdown in that gap would look like a bug.
    expect(timeLeft(1000, 60000)).toBe('0:00');
  });
});

describe('the vendor id as it is written down', () => {
  it('is hex, padded, upper case, the way every Matter document writes it', () => {
    expect(vendorHex(4911)).toBe('0x132F');
    expect(vendorHex(1)).toBe('0x0001');
    expect(vendorHex(0xFFF1)).toBe('0xFFF1');
  });
});

describe('the label of a fabric in words', () => {
  // Returns the key, like the i18n mock of the page tests; a default value wins over it,
  // as in i18next when there is no translation.
  const t = ((key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key) as TFunction;
  const fabric = (over: Partial<MatterFabric>): MatterFabric => (
    { index: 7, adminFabricLabel: '', vendor_id: 4911, ...over }
  );

  it('is the text the bridge chose, for a label typed here and for one the fabric gave itself', () => {
    expect(fabricDisplayLabel(fabric({ label: { source: 'admin', text: 'Home' } }), t)).toBe('Home');
    expect(fabricDisplayLabel(
      fabric({ label: { source: 'local', text: 'Hall', replaced: { source: 'admin', text: 'Home' } } }),
      t,
    )).toBe('Hall');
  });

  it('asks the translations for a vendor by its number, and falls back to the name the bridge gave', () => {
    const asked: string[] = [];
    const spy = ((key: string, options?: { defaultValue?: string }) => {
      asked.push(key);
      return options?.defaultValue ?? key;
    }) as TFunction;

    expect(fabricDisplayLabel(fabric({ label: { source: 'vendor', text: 'Yandex' } }), spy)).toBe('Yandex');
    expect(asked).toEqual(['matter.labels.vendor-4911']);
  });

  it('is the number for a fabric that offers nothing, and for a bridge that sends no label', () => {
    expect(fabricDisplayLabel(fabric({ label: { source: 'none', text: null } }), t))
      .toBe('matter.labels.fabric-unlabelled');
    expect(fabricDisplayLabel(fabric({}), t)).toBe('matter.labels.fabric-unlabelled');
  });

  it('says what a label typed here replaced: the label of the app, or that there was none', () => {
    const over = (replaced: unknown) => fabric({ label: { source: 'local', text: 'Hall', replaced } as any });

    expect(replacedLabelText(over({ source: 'admin', text: 'Home' }), t)).toBe('Home');
    expect(replacedLabelText(over({ source: 'none', text: null }), t)).toBe('matter.labels.none');
    // Nothing was typed here, so nothing was replaced.
    expect(replacedLabelText(fabric({ label: { source: 'admin', text: 'Home' } }), t)).toBeNull();
  });
});
