// @vitest-environment happy-dom
import { render, screen, within } from '@/test/render';
import { buttonState, factIn, factsIn } from '../../test-helpers';
import { AboutCard } from './about-card';
import type { AboutCardProps } from './types';

// Local time: the minute shown is the same in any time zone.
const MADE_AT = new Date(2026, 10, 25, 23, 48).getTime();

/** The value beside the name `term`, as an element: for what stands in it besides text. */
const valueOf = (term: string) => {
  const place = screen.getAllByRole('term').findIndex((one) => one.textContent === term);
  return screen.getAllByRole('definition')[place];
};

const showAbout = (over: Partial<AboutCardProps> = {}) => render(
  <AboutCard
    about={{ name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: MADE_AT }}
    version="0.0.5"
    isBusy={false}
    {...over}
  />,
);

describe('AboutCard', () => {
  it('shows the name, the versions and the node date of the bridge, one line each', () => {
    showAbout();

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'matter-bridge.labels.about-name', 'matter-bridge.labels.about-version', 'matter-bridge.labels.about-matter',
      'matter-bridge.labels.node-created',
    ]);
    expect(factsIn(document.body).slice(0, 3)).toEqual([
      ['matter-bridge.labels.about-name', 'WB-8.5-A1B2C3D4'],
      ['matter-bridge.labels.about-version', '0.0.5'],
      ['matter-bridge.labels.about-matter', '1.6.0'],
    ]);
  });

  it('shows unknown in the lines of a bridge that told nothing and keeps the reset', () => {
    showAbout({ about: undefined });

    expect(factIn(document.body, 'matter-bridge.labels.about-name')).toBe('matter-bridge.labels.unknown');
    expect(factIn(document.body, 'matter-bridge.labels.about-matter')).toBe('matter-bridge.labels.unknown');
    expect(valueOf('matter-bridge.labels.node-created')).toHaveTextContent('matter-bridge.labels.unknown');
    expect(factIn(document.body, 'matter-bridge.labels.about-version')).toBe('0.0.5');
    expect(buttonState('matter-bridge.buttons.reset')).toBe('enabled');
  });

  it('shows the reset and its cost in the line of the node date', () => {
    showAbout();

    const line = within(valueOf('matter-bridge.labels.node-created'));
    expect(line.getByText('25/11/2026, 23:48')).toBeInTheDocument();
    expect(line.getByText('matter-bridge.labels.reset-hint')).toBeInTheDocument();
    expect(line.getByRole('button', { name: 'matter-bridge.buttons.reset' })).toBeInTheDocument();
  });
});
