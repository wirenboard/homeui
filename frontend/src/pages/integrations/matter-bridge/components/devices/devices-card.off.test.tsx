// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen, within } from '@/test/render';
import {
  makeChannel, makeFabric, makePart, makeParts, makeReading, makeUnexposedPart,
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
  describe('devices whose exposure is off', () => {
    const off = makeUnexposedPart(2, 'exposure_off', 'off', { device: { exposure: 'off', is_last_part: false } });
    const secondOff = makeUnexposedPart(2, 'exposure_off', 'off', {
      key: `${off.device.did}/2`, pid: 2, name: 'Part 2/2', device: { exposure: 'off', is_first_part: false },
    });
    const unset = makeUnexposedPart(3, 'exposure_unset', 'off', { device: { exposure: 'unset' } });

    it('shows neither a switch nor a device whose exposure is off, and counts such devices under the list', () => {
      showCard(makeParts([makePart(1), off, secondOff, unset]));

      expect(screen.getByRole('link', { name: 'Device 1' })).toBeInTheDocument();
      expect(screen.queryByText(/Device [23]/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Part [23]/)).not.toBeInTheDocument();
      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.devices-exposure-off(count=2)', { exact: false }))
        .toBeInTheDocument();
    });

    it('says no device is switched on when the list is empty for that reason', () => {
      showCard(makeParts([unset]));

      expect(screen.getByText('matter-bridge.labels.devices-exposure-none')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('does not count devices whose exposure is off when there are none', () => {
      showCard(makeParts([makePart(1)]));

      expect(screen.queryByText(/devices-exposure-off/)).not.toBeInTheDocument();
    });
  });

  describe('on a phone', () => {
    it('lists parts under a band of their device with its zone, each with channels and fabrics passing it by', () => {
      mobile.is = true;
      showCard(makeParts([
        makePart(1, 1, {
          name: 'Socket 1',
          channels: [makeChannel('power', 'wb-mr6c_1/Power', makeReading(null, '12', 'W'))],
          subscription_per_fabric: { not_subscribed_fabrics: [1], answers: [{ index: 1, answer: 'no' }] },
          device: { name: 'Board', zone: { id: 'z1', name: 'Hall' }, is_last_part: false },
        }),
        makePart(1, 2, { name: 'Socket 2', device: { name: 'Board' } }),
      ]));
      const band = screen.getByRole('link', { name: 'Board' }).parentElement;

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(band).toHaveTextContent('Hall');
      expect(partRowOf(band)).toBeNull();
      expect(partRowOf(screen.getByText('Socket 1')))
        .toHaveTextContent(/Socket 1.*12 units\.W.*matter-bridge\.labels\.fabrics-no\(names=Yandex\)/);
      expect(within(partRowOf(screen.getByText('Socket 2'))).queryByRole('link', { name: 'Board' }))
        .not.toBeInTheDocument();
    });
  });
});
