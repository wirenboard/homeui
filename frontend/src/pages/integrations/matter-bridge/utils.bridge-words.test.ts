import i18next from 'i18next';
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { makeStatus } from '@/stores/matter-bridge/fixtures';
import { makeReading } from './fixtures';
import { lockText, readingText, refusalText } from './utils';

// The real words of the page: what a reading and a refusal read as is the whole point here.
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
    // The shared units of homeui lack these three: the page has its own.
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
  const PATH = '/etc/wb-mqtt-matter-bridge-devices.conf';
  const STATUS = makeStatus({
    device_metadata_error: {
      code: 'device_metadata_unread', path: PATH, reason: 'Unexpected end of JSON input', held: false,
      bad_path: null, bad_at: null,
    },
  });

  it.each([
    {
      action: 'pair', code: 'pairing_now',
      said: 'Начать подключение не получилось: к мосту прямо сейчас подключается приложение, попробуйте через минуту',
    },
    {
      action: 'reset', code: 'failed',
      said: 'Сбросить мост не получилось: ошибка моста, подробности в системном журнале, сервис wb-mqtt-matter-bridge',
    },
    // A lock of the structure and being off the network are said in the words the page has for them.
    {
      action: 'settings', code: 'paired',
      said: 'Сохранить настройку не получилось. Не меняется, пока к мосту подключены приложения: отвяжите все '
        + 'фабрики, смените структуру и подключите приложения заново.',
    },
    {
      action: 'pair', code: 'device_metadata_unread',
      said: `Начать подключение не получилось. Мост не в сети: не читается файл ${PATH}, в котором записано, какие `
        + 'устройства отдавать в Matter.',
    },
    { action: 'label', code: 'bad_request', said: 'Сохранить название не получилось: the name is too long' },
  ] as const)('says the refusal $code of $action in the words of the page', ({ action, code, said }) => {
    expect(refusalText(action, { code, error: 'the name is too long' }, STATUS, t)).toBe(said);
  });

  it('says the code itself when the bridge gave no phrase for a code the page does not know', () => {
    expect(refusalText('unpair', { code: 'something_new', error: null }, null, t))
      .toBe('Отвязать не получилось: something_new');
  });
});

describe('lockText', () => {
  it('says why a setting is locked, and the plain "not yet" for a reason of a newer bridge', () => {
    const t = i18n.getFixedT('ru');

    expect(lockText('paired', t)).toMatch(/^Не меняется, пока к мосту подключены приложения/);
    expect(lockText('held_by_a_newer_bridge', t)).toBe('Пока не меняется.');
  });
});
