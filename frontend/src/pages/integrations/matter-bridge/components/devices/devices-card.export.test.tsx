// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { fireEvent, render, screen, within } from '@/test/render';
import {
  didOf, makeFabric, makePart, makeParts,
} from '../../fixtures';
import { partRowOf } from '../../test-helpers';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

beforeEach(() => {
  mobile.is = false;
});

const PARTS = makeParts([
  makePart(1, 1, { name: 'Socket 1', device: { name: 'Board', last: false } }),
  makePart(1, 2, { name: 'Socket 2', device: { name: 'Board' } }),
  makePart(2, 1, { name: 'Smoke', device: { name: 'Smoke', exported: false } }),
]);
const BOARD = { name: 'matter-bridge.labels.export-switch(name=Board)' };
const SMOKE = { name: 'matter-bridge.labels.export-switch(name=Smoke)' };

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

describe('DevicesCard', () => {
  describe('the switch of a device', () => {
    it('shows one switch per device, named by it and set as the bridge holds it', () => {
      showCard(PARTS);

      expect(screen.getAllByRole('checkbox')).toHaveLength(2);
      expect(screen.getByRole('checkbox', BOARD)).toBeChecked();
      expect(screen.getByRole('checkbox', SMOKE)).not.toBeChecked();
    });

    it('calls onExport by did with the opposite of what is held and opens no configurator', () => {
      const onExport = vi.fn();
      const onOpen = vi.fn();
      showCard(PARTS, { onOpenInConfigurator: onOpen, onExport });

      fireEvent.click(screen.getByRole('checkbox', BOARD));
      fireEvent.click(screen.getByRole('checkbox', SMOKE));

      expect(onExport.mock.calls).toEqual([[didOf(1), false], [didOf(2), true]]);
      expect(onOpen).not.toHaveBeenCalled();
    });

    it('disables only the switch being sent and shows a failure at its own device', () => {
      showCard(PARTS, { exportingDids: new Set([didOf(1)]), failedExportDid: didOf(2) });
      const smoke = screen.getByRole('checkbox', SMOKE);

      expect(screen.getByRole('checkbox', BOARD)).toBeDisabled();
      expect(smoke).toBeEnabled();
      expect(screen.getAllByText('matter-bridge.labels.export-failed')).toHaveLength(1);
      expect(within(partRowOf(smoke)).getByText('matter-bridge.labels.export-failed')).toBeInTheDocument();
    });
  });

  describe('on a phone', () => {
    // The board in a zone, its first socket read and followed by the one app; the smoke sensor refused its switch.
    const ZONED = makeParts([
      makePart(1, 1, {
        name: 'Socket 1',
        channels: [{ role: 'power', control: 'wb-mr6c_1/Power', status: 'ok', text: '12 W' }],
        followed_by: { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] },
        device: { name: 'Board', zone: { id: 'z1', name: 'Hall' }, last: false },
      }),
      ...PARTS.list.slice(1),
    ]);

    // A switch inside the button would be invalid markup, and a click on it would open the configurator.
    it('lists parts with the switch beside the device button, the failure, channels and apps below', () => {
      mobile.is = true;
      showCard(ZONED, { fabrics: [makeFabric(1, 'Yandex')], failedExportDid: didOf(2) });
      const board = screen.getByRole('checkbox', BOARD);
      const smoke = screen.getByRole('checkbox', SMOKE);

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(board.closest('button')).toBeNull();
      expect(within(screen.getByRole('button', { name: 'Board · Hall' }).parentElement).getByRole('checkbox'))
        .toBe(board);
      expect(within(partRowOf(smoke)).getByText('matter-bridge.labels.export-failed')).toBeInTheDocument();
      expect(partRowOf(board)).toHaveTextContent(/Socket 1.*12 W.*Yandex/);
    });
  });
});
