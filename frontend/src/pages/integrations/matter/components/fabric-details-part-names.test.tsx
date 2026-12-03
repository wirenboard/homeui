// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import {
  DEVICES, YANDEX_FOLLOWING_SOME, shortIdOf, tailOf,
} from '../fixtures';
import { FabricDetails } from './fabric-details';

// The words a part is put into: with the values beside the key, so the name in a sentence is seen.
vi.mock('react-i18next', () => {
  const t = (key: string, params?: Record<string, unknown>) => {
    const values = Object.entries(params ?? {})
      .filter(([name]) => name !== 'defaultValue')
      .map(([, value]) => value);
    return values.length > 0 ? `${key}(${values.join('|')})` : key;
  };
  return {
    useTranslation: () => ({ t, i18n: { language: 'en', changeLanguage: vi.fn(), t } }),
    Trans: ({ children }: any) => children,
    initReactI18next: { type: '3rdParty', init: vi.fn() },
  };
});

const NOW = 1_800_000_000_000;

const show = (fabric = YANDEX_FOLLOWING_SOME) => render(
  <FabricDetails
    fabric={fabric}
    parts={DEVICES.list}
    now={NOW}
    isChecking={false}
    hasCheckFailed={false}
    onCheck={vi.fn()}
  />,
);

const valueOf = (label: string) => screen.getByText(label).closest('.matter-fact').querySelector('dd').textContent;

/**
 * A fabric speaks of a part by its key, and the bridge sends its name in English: a part of
 * a device with no name is called by its row here, so one part is one name on the page.
 */
describe('FabricDetails, the parts a fabric speaks of, called as the list of devices calls them', () => {
  it('names the parts a controller does not follow as their rows do', () => {
    show();

    expect(valueOf('matter.labels.fact-not-watching'))
      .toBe(`Влажность у окна, Тройная розетка 2, matter.labels.device-unnamed(${tailOf(15)}) 2`);
  });

  it('names the part of a command as its row does, and one gone from the list by the name of the bridge', () => {
    show();

    const unnamed = `matter.labels.device-unnamed(${tailOf(15)}) 2`;
    expect(screen.getByText((text) => text.startsWith(`matter.labels.command(${unnamed}|`))).toBeInTheDocument();
    expect(screen.getByText((text) => text.startsWith(`matter.labels.command(#${shortIdOf(99, 1)}|`)))
      .toBeInTheDocument();
    expect(screen.queryByText(/Device /)).not.toBeInTheDocument();
  });

  it('names the last command as its row does, from a bridge that keeps the count alone', () => {
    show({ ...YANDEX_FOLLOWING_SOME, commands: { ...YANDEX_FOLLOWING_SOME.commands, recent: undefined } });

    expect(screen.getByText(`matter.labels.device-unnamed(${tailOf(15)}) 2`)).toBeInTheDocument();
  });
});
