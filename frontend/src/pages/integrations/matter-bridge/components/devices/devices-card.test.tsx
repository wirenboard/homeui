// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import {
  makePart, makeParts, shortIdOf, tailOf,
} from '../../fixtures';
import { factIn, partRows } from '../../test-helpers';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

// A board of two parts, the first called as the board, and a sensor alone.
const BOARD = { name: 'Board', zone: { id: 'z1', name: 'Switchboard' } };
const FIRST = makePart(1, 1, { name: 'Board', as_device: true, type: 'outlet', device: { ...BOARD, last: false } });
const SECOND = makePart(1, 2, { name: 'Socket 2', type: 'outlet', device: BOARD });
const PROBE = makePart(2, 1, { name: 'Probe', type: 'sensor.temperature', device: { name: 'Sensor' } });
// The bridge named both the device and its part; the page says them its own way.
const NAMELESS = makePart(3, 2, {
  name: `Device ${tailOf(3)} 2`, derived: true, device: { name: `Device ${tailOf(3)}`, derived: true, first: true },
});

const toggle = (name: string) => (
  screen.getByRole('button', { name: `matter-bridge.buttons.part-details(name=${name})` })
);

describe('DevicesCard', () => {
  it('shows a device once with its zone and a nameless device by its tail', () => {
    const unnamed = `matter-bridge.labels.device-unnamed(tail=${tailOf(3)})`;

    showCard(makeParts([FIRST, SECOND, PROBE, NAMELESS]));

    expect(partRows().map((row) => ({
      device: [...row.querySelectorAll('.matterBridge-deviceLink, .matterBridge-deviceLink + .matterBridge-rowLine')]
        .map((words) => words.textContent).join(' · ') || null,
      name: row.querySelector('.matterBridge-rowName')?.textContent ?? null,
      type: [...row.querySelectorAll('.matterBridge-rowLine')].pop().textContent,
    }))).toEqual([
      { device: 'Board · Switchboard', name: null, type: 'configurator.types.outlet.name' },
      { device: null, name: 'Socket 2', type: 'configurator.types.outlet.name' },
      { device: 'Sensor', name: 'Probe', type: 'configurator.types.sensor.temperature.name' },
      { device: unnamed, name: `${unnamed} 2`, type: 'configurator.types.outlet.name' },
    ]);
  });

  it('opens the configurator from the device name and from the button under the details', () => {
    const onOpenInConfigurator = vi.fn();
    showCard(makeParts([FIRST, SECOND, PROBE]), { onOpenInConfigurator });
    const sensor = screen.getByRole('button', { name: 'Sensor' });

    fireEvent.click(toggle('Socket 2'));
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.open-configurator' }));
    fireEvent.click(sensor);

    expect(onOpenInConfigurator.mock.calls).toEqual([[SECOND], [PROBE]]);
    expect(sensor).toHaveAttribute('title', 'matter-bridge.labels.open-device(name=Sensor)');
  });

  it('opens and closes the details of a part by its own button alone', () => {
    showCard(makeParts([FIRST, SECOND, PROBE]));

    fireEvent.click(toggle('Socket 2'));
    fireEvent.click(screen.getByRole('button', { name: 'Sensor' }));

    expect(['Board', 'Socket 2', 'Probe'].map((name) => toggle(name).getAttribute('aria-expanded')))
      .toEqual(['false', 'true', 'false']);
    expect(factIn(document.body, 'matter-bridge.labels.fact-short-id')).toBe(shortIdOf(1, 2));

    fireEvent.click(toggle('Socket 2'));

    expect(screen.queryByText('matter-bridge.labels.fact-short-id')).not.toBeInTheDocument();
  });

  it('hides the column of apps while no app is paired', () => {
    showCard(makeParts([makePart(1)]));

    expect(screen.getAllByRole('columnheader').map((column) => column.textContent))
      .not.toContain('matter-bridge.labels.column-apps');
  });

  it.each([
    { skipped: 0, isUnread: false, said: 'matter-bridge.labels.devices-empty' },
    { skipped: 2, isUnread: false, said: 'matter-bridge.labels.devices-none-read' },
    { skipped: 0, isUnread: true, said: 'matter-bridge.labels.devices-unread' },
  ])('shows $said and no table for an empty list', ({ skipped, isUnread, said }) => {
    showCard(makeParts([], { skipped }), { isUnread });

    expect(screen.getByText(said)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  // A broken file leaves the last good parts.
  it('keeps showing its parts and does not say unread while the config is unread', () => {
    showCard(makeParts([makePart(1, 1, { name: 'Kitchen socket' })]), { isUnread: true });

    expect(screen.getByText('Kitchen socket')).toBeInTheDocument();
    expect(screen.queryByText('matter-bridge.labels.devices-unread')).not.toBeInTheDocument();
  });

  it('shows how many devices were skipped and links the configurator', () => {
    showCard(makeParts([makePart(1)], { skipped: 3 }));

    expect(screen.getByText('matter-bridge.labels.devices-skipped(count=3)', { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'matter-bridge.labels.devices-link' }))
      .toHaveAttribute('href', '/integrations/device-configurator');
  });

  it('does not count skipped devices when none were and still links the configurator', () => {
    showCard(makeParts([makePart(1)], { skipped: 0 }));

    expect(screen.queryByText(/matter-bridge\.labels\.devices-skipped/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'matter-bridge.labels.devices-link' }))
      .toHaveAttribute('href', '/integrations/device-configurator');
  });
});
