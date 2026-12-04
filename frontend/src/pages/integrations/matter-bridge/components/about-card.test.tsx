// @vitest-environment happy-dom
import { fireEvent, render, screen, within } from '@/test/render';
import { buttonState, factIn, valueOf } from '../test-helpers';
import type { AboutCardProps } from '../types';
import { AboutCard } from './about-card';

// The card «О мосте»: what the bridge says of itself, in lines of "name - value", and its reset.

// Used by several groups below. Local time: the minute shown is the same in any time zone.
const MADE_AT = new Date(2026, 10, 25, 23, 48).getTime();
const MADE = '25/11/2026, 23:48';

const showAbout = (over: Partial<AboutCardProps> = {}) => render(
  <AboutCard
    about={{ name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.0', identity_since: MADE_AT }}
    version="0.0.5"
    isBusy={false}
    onReset={vi.fn()}
    {...over}
  />,
);

describe('AboutCard, its lines', () => {
  it('says what the bridge told of itself, one line each, no counts', () => {
    showAbout();

    expect(screen.getByRole('heading', { level: 4, name: 'matter-bridge.labels.about' })).toBeInTheDocument();
    // How many fabrics and devices there are the cards above say; the vendor line went on 26.11.2026.
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'matter-bridge.labels.about-name', 'matter-bridge.labels.about-version', 'matter-bridge.labels.about-matter',
      'matter-bridge.labels.node-created',
    ]);
    expect(factIn(document.body, 'matter-bridge.labels.about-name')).toBe('WB-8.5-A1B2C3D4');
    expect(factIn(document.body, 'matter-bridge.labels.about-version')).toBe('0.0.5');
    expect(factIn(document.body, 'matter-bridge.labels.about-matter')).toBe('1.6.0');
  });

  it('keeps every line as "unknown" for a bridge that told nothing', () => {
    showAbout({ about: undefined });

    expect(factIn(document.body, 'matter-bridge.labels.about-name')).toBe('matter-bridge.labels.unknown');
    expect(factIn(document.body, 'matter-bridge.labels.about-matter')).toBe('matter-bridge.labels.unknown');
    // What the page knows without the bridge stays.
    expect(factIn(document.body, 'matter-bridge.labels.about-version')).toBe('0.0.5');
    // The third "unknown" is when the node was made, and the reset is still offered.
    expect(screen.getAllByText('matter-bridge.labels.unknown')).toHaveLength(3);
    expect(buttonState('matter-bridge.buttons.reset')).toBe('enabled');
  });
});

describe('AboutCard, the reset', () => {
  it('offers the reset and its cost in the node date line', () => {
    const onReset = vi.fn();
    showAbout({ onReset });

    const line = within(valueOf(document.body, 'matter-bridge.labels.node-created'));
    expect(line.getByText(MADE)).toBeInTheDocument();
    expect(line.getByText('matter-bridge.labels.reset-hint')).toBeInTheDocument();
    fireEvent.click(line.getByRole('button', { name: 'matter-bridge.buttons.reset' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('locks the reset while another request to the bridge is pending', () => {
    showAbout({ isBusy: true });

    expect(buttonState('matter-bridge.buttons.reset')).toBe('disabled');
  });
});
