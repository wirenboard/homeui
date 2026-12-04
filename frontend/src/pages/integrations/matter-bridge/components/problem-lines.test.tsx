// @vitest-environment happy-dom
import en from '@/i18n/locales/en.json';
import ru from '@/i18n/locales/ru.json';
import { render, screen } from '@/test/render';
import { ProblemLines } from './problem-lines';

const words = (bundle: { matter: { labels: object } }, key: string) => (
  (bundle.matter.labels as Record<string, string>)[key]
);

// The real words, not keys: the link is a part of the sentence in each language.
describe('ProblemLines, a problem over the Matter page in two lines', () => {
  it.each([['ru', ru, 'конфигураторе'], ['en', en, 'configurator']] as const)(
    'makes a link of the marked part of what to do about a missing config, in %s',
    (_lang, bundle, linked) => {
      render(
        <ProblemLines
          head={words(bundle, 'network-config_missing')}
          todo={words(bundle, 'network-config_missing-do')}
          to="/configurator"
        />,
      );

      const link = screen.getByRole('link');
      expect(link.textContent).toBe(linked);
      expect(link.getAttribute('href')).toBe('/configurator');
      expect(document.body.textContent).not.toContain('<link>');
      expect(screen.getByText(words(bundle, 'network-config_missing'))).toBeInTheDocument();
    },
  );

  it('leaves a sentence with nothing marked as it is, without a link', () => {
    render(
      <ProblemLines
        head={words(ru, 'network-config_unread')}
        todo={words(ru, 'network-config_unread-do')}
        to="/configurator"
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(words(ru, 'network-config_unread-do'))).toBeInTheDocument();
  });

  // The file of the switches is mended or removed by hand: no page to send a person to.
  it('says what to do without the marks when there is no page to go to', () => {
    render(<ProblemLines head="Head" todo="Fix the <link>file</link> by hand" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Fix the file by hand')).toBeInTheDocument();
  });
});
