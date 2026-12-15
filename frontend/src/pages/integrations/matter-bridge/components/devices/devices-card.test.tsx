// @vitest-environment happy-dom
import { typeName } from '@/pages/integrations/device-configurator/utils';
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import {
  makeFabric, makePart, makeParts, shortIdOf, tailOf,
} from '../../fixtures';
import { factIn, partRows } from '../../test-helpers';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} structure="part_as_flat_device" {...props} />,
);

const BOARD = { name: 'Board', zone: { id: 'z1', name: 'Switchboard' } };
const FIRST = makePart(1, 1, {
  name: 'Board', name_is_device_name: true, configurator_type: 'socket', device: { ...BOARD, is_last_part: false },
});
const SECOND = makePart(1, 2, { name: 'Socket 2', configurator_type: 'socket', device: BOARD });
const PROBE = makePart(2, 1, { name: 'Probe', configurator_type: 'sensor.temperature', device: { name: 'Sensor' } });
const NAMELESS = makePart(3, 2, {
  name: `Device ${tailOf(3)} 2`,
  name_generated: true,
  device: { name: `Device ${tailOf(3)}`, name_generated: true, is_first_part: true },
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
      { device: 'Board · Switchboard', name: null, type: typeName('socket') },
      { device: null, name: 'Socket 2', type: typeName('socket') },
      { device: 'Sensor', name: 'Probe', type: typeName('sensor.temperature') },
      { device: unnamed, name: `${unnamed} 2`, type: typeName('socket') },
    ]);
  });

  it('links the device name to the device in the configurator and the part name to the part', () => {
    showCard(makeParts([FIRST, SECOND, PROBE]));
    const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
    const page = '/integrations/device-configurator';
    const deviceOf = ({ device }: typeof PROBE) => `${page}/${encodeURIComponent(device.did)}`;
    const sensor = screen.getByRole('link', { name: 'Sensor' });

    expect(sensor).toHaveAttribute('href', deviceOf(PROBE));
    expect(sensor).toHaveAttribute('title', 'matter-bridge.labels.open-device(name=Sensor)');
    expect(href('Socket 2')).toBe(`${deviceOf(SECOND)}?pid=2`);
  });

  it('opens and closes the details of a part by its own button alone', () => {
    showCard(makeParts([FIRST, SECOND, PROBE]));

    fireEvent.click(toggle('Socket 2'));
    fireEvent.click(screen.getByRole('link', { name: 'Sensor' }));

    expect(['Board', 'Socket 2', 'Probe'].map((name) => toggle(name).getAttribute('aria-expanded')))
      .toEqual(['false', 'true', 'false']);
    expect(factIn(document.body, 'matter-bridge.labels.fact-short-id')).toBe(shortIdOf(1, 2));

    fireEvent.click(toggle('Socket 2'));

    expect(screen.queryByText('matter-bridge.labels.fact-short-id')).not.toBeInTheDocument();
  });

  it('shows the parts in four columns with a fabric paired, the fabrics said only beside a part they pass by', () => {
    showCard(makeParts([makePart(1)]), { fabrics: [makeFabric(1, 'Yandex')] });

    expect(screen.getAllByRole('columnheader').map((column) => column.textContent)).toEqual([
      'matter-bridge.labels.column-name', 'matter-bridge.labels.column-part', 'matter-bridge.labels.column-value',
      'matter-bridge.labels.column-actions',
    ]);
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
