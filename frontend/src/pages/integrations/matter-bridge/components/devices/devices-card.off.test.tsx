// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen, within } from '@/test/render';
import { makeFabric, makePart, makeParts } from '../../fixtures';
import { partRowOf } from '../../test-helpers';
import { DevicesCard } from './devices-card';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

beforeEach(() => {
  mobile.is = false;
});

const showCard = (parts: MatterBridgeParts) => render(
  <DevicesCard parts={parts} fabrics={[makeFabric(1, 'Yandex')]} onOpenInConfigurator={vi.fn()} />,
);

describe('DevicesCard', () => {
  describe('devices switched off for the bridge', () => {
    it('shows no switch on the page and counts the switched off devices under the list', () => {
      showCard(makeParts([makePart(1)], { switched_off: 2 }));

      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.devices-switched-off(count=2)', { exact: false }))
        .toBeInTheDocument();
    });

    it('says all devices are switched off when the list is empty for that reason', () => {
      showCard(makeParts([], { switched_off: 1 }));

      expect(screen.getByText('matter-bridge.labels.devices-all-off')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('does not count switched off devices when there are none', () => {
      showCard(makeParts([makePart(1)]));

      expect(screen.queryByText(/devices-switched-off/)).not.toBeInTheDocument();
    });
  });

  describe('on a phone', () => {
    it('lists parts under the device button with its zone, channels and apps below', () => {
      mobile.is = true;
      showCard(makeParts([
        makePart(1, 1, {
          name: 'Socket 1',
          channels: [{ role: 'power', control: 'wb-mr6c_1/Power', status: 'ok', text: '12 W' }],
          followed_by: { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] },
          device: { name: 'Board', zone: { id: 'z1', name: 'Hall' }, last: false },
        }),
        makePart(1, 2, { name: 'Socket 2', device: { name: 'Board' } }),
      ]));
      const board = screen.getByRole('button', { name: 'Board · Hall' });

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(partRowOf(board)).toHaveTextContent(/Socket 1.*12 W.*Yandex/);
      expect(within(partRowOf(screen.getByText('Socket 2'))).queryByRole('button', { name: /Board/ }))
        .not.toBeInTheDocument();
    });
  });
});
