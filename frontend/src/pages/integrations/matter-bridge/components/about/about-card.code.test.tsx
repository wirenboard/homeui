// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { buttonState } from '../../test-helpers';
import { AboutCard } from './about-card';
import type { AboutCardProps } from './types';

const showAbout = (over: Partial<AboutCardProps> = {}) => render(
  <AboutCard
    about={{ name: 'WB-8.5-A1B2C3D4', matter_version: '1.6.1', identity_since: 0 }}
    version="0.0.8"
    isBusy={false}
    {...over}
  />,
);
const terms = () => screen.getAllByRole('term').map((term) => term.textContent);

describe('AboutCard', () => {
  describe('the pairing code', () => {
    it('offers a new code above the reset while the bridge would change it', () => {
      showAbout({ canChangeCode: true });

      expect(terms().slice(-2)).toEqual(['matter-bridge.labels.pairing-code', 'matter-bridge.labels.node-created']);
      expect(screen.getByText('matter-bridge.labels.pairing-code-hint')).toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.new-code')).toBe('enabled');
    });

    it('holds the new code while a request to the bridge is on its way', () => {
      showAbout({ canChangeCode: true, isBusy: true });

      expect(buttonState('matter-bridge.buttons.new-code')).toBe('disabled');
    });

    it('has no line for the code while the bridge would not change it', () => {
      showAbout({ canChangeCode: false });

      expect(terms()).not.toContain('matter-bridge.labels.pairing-code');
      expect(buttonState('matter-bridge.buttons.new-code')).toBe('absent');
      expect(buttonState('matter-bridge.buttons.reset')).toBe('enabled');
    });
  });
});
