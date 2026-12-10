// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen, within } from '@/test/render';
import {
  makeChannel, makeFabric, makePart, makeParts, makeReading,
} from '../../fixtures';
import { partRowOf } from '../../test-helpers';
import { DevicesCard } from './devices-card';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

beforeEach(() => {
  mobile.is = false;
});

const showCard = (parts: MatterBridgeParts) => render(
  <DevicesCard parts={parts} fabrics={[makeFabric(1, 'Yandex')]} structure="part_as_flat_device" />,
);

describe('DevicesCard', () => {
  describe('devices not given to the bridge', () => {
    it('shows no switch on the page and counts the devices not given under the list', () => {
      showCard(makeParts([makePart(1)], { not_given: 2 }));

      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.devices-not-given(count=2)', { exact: false }))
        .toBeInTheDocument();
    });

    it('says no device is switched on when the list is empty for that reason', () => {
      showCard(makeParts([], { not_given: 1 }));

      expect(screen.getByText('matter-bridge.labels.devices-none-given')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('does not count devices not given when there are none', () => {
      showCard(makeParts([makePart(1)]));

      expect(screen.queryByText(/devices-not-given/)).not.toBeInTheDocument();
    });
  });

  describe('on a phone', () => {
    it('lists parts under a band of their device with its zone, each with channels and the apps passing it by', () => {
      mobile.is = true;
      showCard(makeParts([
        makePart(1, 1, {
          name: 'Socket 1',
          channels: [makeChannel('power', 'wb-mr6c_1/Power', makeReading(null, '12', 'W'))],
          followed_by: { missed_by: [1], answers: [{ index: 1, answer: 'no' }] },
          device: { name: 'Board', zone: { id: 'z1', name: 'Hall' }, last: false },
        }),
        makePart(1, 2, { name: 'Socket 2', device: { name: 'Board' } }),
      ]));
      const band = screen.getByRole('link', { name: 'Board' }).parentElement;

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(band).toHaveTextContent('Hall');
      expect(partRowOf(band)).toBeNull();
      expect(partRowOf(screen.getByText('Socket 1')))
        .toHaveTextContent(/Socket 1.*12 units\.W.*matter-bridge\.labels\.apps-no\(names=Yandex\)/);
      expect(within(partRowOf(screen.getByText('Socket 2'))).queryByRole('link', { name: 'Board' }))
        .not.toBeInTheDocument();
    });
  });
});
