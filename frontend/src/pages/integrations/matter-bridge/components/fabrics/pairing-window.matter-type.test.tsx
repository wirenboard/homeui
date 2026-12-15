// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { PairingWindow } from './pairing-window';
import type { PairingWindowProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const HINT = 'matter-bridge.labels.window-matter-type';

const showWindow = (over: Partial<PairingWindowProps>) => render(
  <PairingWindow
    pairing={null}
    hasNoFabrics={true}
    exposedCount={5}
    configuredCount={5}
    clockOffset={0}
    isAskingBridge={false}
    hasExpired={false}
    isBridgeOffline={false}
    onAdd={vi.fn()}
    onClose={vi.fn()}
    {...over}
  />,
);

describe('PairingWindow', () => {
  it.each([
    { what: 'no fabric yet and a part to choose for', over: { hasMatterTypeChoice: true }, isSaid: true },
    { what: 'nothing to choose', over: { hasMatterTypeChoice: false }, isSaid: false },
    { what: 'a fabric already', over: { hasMatterTypeChoice: true, hasNoFabrics: false }, isSaid: false },
    { what: 'nothing exposed', over: { hasMatterTypeChoice: true, exposedCount: 0 }, isSaid: false },
  ])('says where the Matter type is chosen only with $what', ({ over, isSaid }) => {
    showWindow(over);

    expect(screen.queryByText(HINT) !== null).toBe(isSaid);
  });
});
