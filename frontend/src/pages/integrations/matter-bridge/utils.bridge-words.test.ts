import i18next from 'i18next';
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { makeReading } from './fixtures';
import { lockText, networkCardItems, readingText, refusalText } from './utils';

const i18n = i18next.createInstance();
void i18n.init({
  lng: 'ru',
  initAsync: false,
  resources: { ru: { translation: ru }, en: { translation: en } },
});

describe('readingText', () => {
  it.each([
    { reading: makeReading('on'), ru: 'Включено', en: 'On' },
    { reading: makeReading('no_motion'), ru: 'Нет движения', en: 'No motion' },
    { reading: makeReading(null, '23.5', 'deg C'), ru: '23.5 °C', en: '23.5 °C' },
    { reading: makeReading(null, '40', '%'), ru: '40 %', en: '40 %' },
    { reading: makeReading(null, '4000', 'K'), ru: '4000 К', en: '4000 K' },
    { reading: makeReading('air_good', '420', 'ppm'), ru: '420 ppm, воздух хороший', en: '420 ppm, good air' },
    { reading: makeReading('open_by', '30', '%'), ru: 'Открыто на 30 %', en: '30 % open' },
    { reading: makeReading('below', '1', 'lx'), ru: 'Меньше 1 лк', en: 'Below 1 lx' },
    { reading: makeReading(null, '#FF0000'), ru: '#FF0000', en: '#FF0000' },
  ])('says "$ru" in Russian and "$en" in English', ({ reading, ru: inRussian, en: inEnglish }) => {
    expect(readingText(reading, i18n.getFixedT('ru'))).toBe(inRussian);
    expect(readingText(reading, i18n.getFixedT('en'))).toBe(inEnglish);
  });

  it.each([
    { reading: makeReading('very_dry', '5', '%'), said: 'very_dry 5 %' },
    { reading: makeReading(null, '7', 'furlong'), said: '7 furlong' },
  ])('says a word or a unit of a newer bridge in its codes: $said', ({ reading, said }) => {
    expect(readingText(reading, i18n.getFixedT('ru'))).toBe(said);
  });
});

describe('refusalText', () => {
  const t = i18n.getFixedT('ru');
  const PATH = '/etc/wb-mqtt-matter-bridge.conf';
  const STATUS = makeStatus({
    connector_config_error: {
      code: 'connector_config_unread', path: PATH, reason: 'Unexpected end of JSON input', has_last_good: false,
      bad_path: null, bad_at: null,
    },
  });

  it.each([
    {
      action: 'pair', code: 'pairing_now',
      said: 'Не удалось начать подключение: к мосту прямо сейчас подключается приложение, попробуйте через минуту',
    },
    {
      action: 'reset', code: 'failed',
      said: 'Не удалось сбросить мост: сбой в мосте, подробности в системном журнале, сервис wb-mqtt-matter-bridge',
    },
    {
      action: 'settings', code: 'paired',
      said: 'Не удалось сохранить настройку. Недоступно, пока к мосту подключены приложения.',
    },
    {
      action: 'pair', code: 'connector_config_unread',
      said: 'Не удалось начать подключение. Мост не в сети: не читается конфиг Matter Bridge.',
    },
    { action: 'label', code: 'bad_request', said: 'Не удалось сохранить название: the name is too long' },
  ] as const)('says the refusal $code of $action in the words of the page', ({ action, code, said }) => {
    expect(refusalText(action, { code, error: 'the name is too long' }, STATUS, t)).toBe(said);
  });

  it.each([
    { word: 'waiting_for_network', said: 'Не удалось сбросить мост. Мост ждёт сеть.' },
    { word: 'error_network_unreachable', said: 'Не удалось сбросить мост. Мост не в сети: сеть недоступна.' },
  ])('says a reset refused for no network as the page says it over the dialog when the bridge says $word', ({
    word, said,
  }) => {
    expect(refusalText('reset', { code: 'no_network', error: null }, makeStatus({ service_status: word }), t))
      .toBe(said);
  });

  it('says the code itself when the bridge gave no phrase for a code the page does not know', () => {
    expect(refusalText('unpair', { code: 'something_new', error: null }, null, t))
      .toBe('Не удалось отвязать фабрику: something_new');
  });
});

describe('networkCardItems', () => {
  it.each([
    {
      cards: [{ name: 'eth0', state: 'no_link' }, { name: 'wlan0', state: 'off' }],
      said: ['eth0 — нет связи', 'wlan0 — выключена'],
    },
    {
      cards: [
        { name: 'eth0', state: 'no_address' }, { name: 'eth1', state: 'ipv6_disabled' },
        { name: 'wlan0', state: 'no_link' }, { name: 'wlan1', state: 'no_link' },
      ],
      said: ['eth0 — связь есть, адреса IPv6 нет', 'eth1 — выключен IPv6', 'wlan0 — нет связи', 'wlan1 — нет связи'],
    },
    {
      cards: [{ name: 'wlan0', state: 'no_address' }, { name: 'eth0', state: 'no_link' }],
      said: ['wlan0 — связь есть, адреса IPv6 нет', 'eth0 — нет связи'],
    },
    { cards: [], said: [] },
    { cards: null, said: [] },
  ])('returns one Russian line a card, in the given order, for the cards $cards', ({ cards, said }) => {
    expect(networkCardItems(cards, i18n.getFixedT('ru'))).toEqual(said);
  });
});

describe('lockText', () => {
  it('says why a setting is locked, and the plain "unavailable for now" for a reason of a newer bridge', () => {
    const t = i18n.getFixedT('ru');

    expect(lockText('paired', t)).toMatch(/^Недоступно, пока к мосту подключены приложения/);
    expect(lockText('held_by_a_newer_bridge', t)).toBe('Пока недоступно.');
  });
});
