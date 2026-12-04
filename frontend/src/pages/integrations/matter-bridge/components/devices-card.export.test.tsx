// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { fireEvent, render, screen, within } from '@/test/render';
import { didOf, makePart, makeParts } from '../fixtures';
import { partRowOf } from '../test-helpers';
import type { DevicesCardProps } from '../types';
import { DevicesCard } from './devices-card';

// The switch "give to Matter" of a device: one for a device, by its name, as the bridge holds it.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

// A board of two parts, given to Matter, and a smoke sensor switched off.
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

describe.each([['in the table', false], ['on a phone', true]] as const)('DevicesCard, the switch of a device %s', (
  _where, isMobile,
) => {
  beforeEach(() => {
    mobile.is = isMobile;
  });

  it('stands once per device, named by it, as the bridge holds it', () => {
    showCard(PARTS);

    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('checkbox', BOARD)).toBeChecked();
    expect(screen.getByRole('checkbox', SMOKE)).not.toBeChecked();
  });

  it('asks the opposite of what is held, by did, opening nothing', () => {
    const onExport = vi.fn();
    const onOpen = vi.fn();
    showCard(PARTS, { onOpenInConfigurator: onOpen, onExport });

    fireEvent.click(screen.getByRole('checkbox', BOARD));
    fireEvent.click(screen.getByRole('checkbox', SMOKE));

    expect(onExport.mock.calls).toEqual([[didOf(1), false], [didOf(2), true]]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('is busy for its own request, says a failure at its device', () => {
    showCard(PARTS, { exportingDids: new Set([didOf(1)]), failedExportDid: didOf(2) });
    const smoke = screen.getByRole('checkbox', SMOKE);

    expect(screen.getByRole('checkbox', BOARD)).toBeDisabled();
    expect(smoke).toBeEnabled();
    expect(screen.getAllByText('matter-bridge.labels.export-failed')).toHaveLength(1);
    expect(within(partRowOf(smoke)).getByText('matter-bridge.labels.export-failed')).toBeInTheDocument();
  });
});

describe('DevicesCard, the switch of a device on a phone', () => {
  // A label with an input inside a button is invalid, and a click on it would open the configurator.
  it('stands beside the button of the device, not in it', () => {
    mobile.is = true;
    showCard(PARTS);

    const board = screen.getByRole('checkbox', BOARD);
    expect(board.closest('button')).toBeNull();
    expect(within(screen.getByRole('button', { name: 'Board' }).parentElement).getByRole('checkbox')).toBe(board);
  });
});
