// @vitest-environment happy-dom
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { render, screen } from '@/test/render';
import { ProblemLines } from './problem-lines';

// A problem over the Matter Bridge page in two lines, in the real words: the link is a part of the sentence.
const words = (bundle: { 'matter-bridge': { labels: object } }, key: string) => (
  (bundle['matter-bridge'].labels as Record<string, string>)[key]
);

describe('ProblemLines, a problem over the Matter Bridge page in two lines', () => {
  it.each([['ru', ru, 'конфигураторе'], ['en', en, 'configurator']] as const)(
    'links the marked part of the missing-config advice, in %s',
    (_lang, bundle, linked) => {
      render(
        <ProblemLines
          head={words(bundle, 'network-config_missing')}
          todo={words(bundle, 'network-config_missing-do')}
          to="/configurator"
        />,
      );

      expect(screen.getByRole('link', { name: linked })).toHaveAttribute('href', '/configurator');
      expect(screen.getByText(words(bundle, 'network-config_missing'))).toBeInTheDocument();
      expect(document.body.textContent).not.toContain('<link>');
    },
  );

  it.each([
    // The config is mended in the file, not on a page.
    ['nothing is marked', 'Mend the config by hand', '/configurator', 'Mend the config by hand'],
    // The file of the switches is mended or removed by hand.
    ['there is no page to go to', 'Fix the <link>file</link> by hand', undefined, 'Fix the file by hand'],
  ])('says what to do without a link when %s', (_why, todo, to, said) => {
    render(<ProblemLines head="Head" todo={todo} to={to} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(said)).toBeInTheDocument();
  });
});
