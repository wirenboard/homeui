// @vitest-environment happy-dom
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { render, screen } from '@/test/render';
import { ProblemLines } from './problem-lines';

const words = (bundle: { 'matter-bridge': { labels: object } }, key: string) => (
  (bundle['matter-bridge'].labels as Record<string, string>)[key]
);

describe('ProblemLines', () => {
  it.each([
    { code: 'config_missing', lang: 'ru', bundle: ru, linked: 'конфигураторе' },
    { code: 'config_missing', lang: 'en', bundle: en, linked: 'configurator' },
    { code: 'not_configured', lang: 'ru', bundle: ru, linked: 'конфигураторе' },
    { code: 'not_configured', lang: 'en', bundle: en, linked: 'configurator' },
  ])('links the marked part of the $code advice in $lang', ({ code, bundle, linked }) => {
    render(
      <ProblemLines
        head={words(bundle, `network-${code}`)}
        todo={words(bundle, `network-${code}-do`)}
        to="/integrations/device-configurator"
      />,
    );

    expect(screen.getByRole('link', { name: linked })).toHaveAttribute('href', '/integrations/device-configurator');
    expect(screen.getByText(words(bundle, `network-${code}`))).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('<link>');
  });

  it('shows a list under what to do, one line an item, and the advice under it', () => {
    render(
      <ProblemLines
        head="Head"
        todo="The bridge waits"
        list={{ head: 'Network cards:', items: ['eth0 — no link', 'wlan0 — off'] }}
        advice="Check the cable"
      />,
    );

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['eth0 — no link', 'wlan0 — off']);
    expect(document.body.textContent).toBe(
      ['Head', 'The bridge waits', 'Network cards:', 'eth0 — no link', 'wlan0 — off', 'Check the cable'].join(''),
    );
  });

  it('shows what to do without a link when nothing in it is marked', () => {
    render(<ProblemLines head="Head" todo="Mend the config by hand" to="/integrations/device-configurator" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Mend the config by hand')).toBeInTheDocument();
  });
});
