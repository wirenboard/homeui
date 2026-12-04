// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import {
  CLIMATE_COPY, CLIMATE_COPY_HUMIDITY, CLIMATE_HUMIDITY, CLIMATE_TEMPERATURE, makeFabric, makePart, makeParts,
  shortIdOf, tailOf,
} from '../fixtures';
import {
  factIn, nameOf, seen, textAround,
} from '../test-helpers';
import type { DevicesCardProps } from '../types';
import { DevicesCard } from './devices-card';

// The card of devices: a row is a part, its device named at the first; the lines of a row and the
// switch - devices-card.lines and devices-card.export. The words of the page show what they were given.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

beforeEach(() => {
  mobile.is = false;
});

// Used by several groups below.
const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

const WHERE = [['in the table', false], ['on a phone', true]] as const;

describe.each(WHERE)('DevicesCard %s', (_where, isMobile) => {
  beforeEach(() => {
    mobile.is = isMobile;
  });

  // A board of two parts, the first called as the board, and a sensor alone.
  const BOARD = { name: 'Board', zone: { id: 'z1', name: 'Switchboard' } };
  const FIRST = makePart(1, 1, {
    name: 'Board', as_device: true, type: 'outlet', device: { ...BOARD, last: false },
  });
  const SECOND = makePart(1, 2, { name: 'Socket 2', type: 'outlet', device: BOARD });
  const PROBE = makePart(2, 1, { name: 'Probe', type: 'sensor.temperature', device: { name: 'Sensor' } });

  it('names a device once with its zone, its parts joined without lines', () => {
    showCard(makeParts([FIRST, SECOND, PROBE]));

    expect(seen()).toEqual([
      { device: 'Board · Switchboard', name: null, type: 'configurator.types.outlet.name', inDevice: true },
      { device: null, name: 'Socket 2', type: 'configurator.types.outlet.name', inDevice: false },
      { device: 'Sensor', name: 'Probe', type: 'configurator.types.sensor.temperature.name', inDevice: false },
    ]);
  });

  it('toggles the details of the part whose button was pressed', () => {
    showCard(makeParts([FIRST, SECOND]));
    const toggle = () => screen.getByRole('button', { name: 'matter-bridge.buttons.part-details(name=Socket 2)' });

    fireEvent.click(toggle());
    expect(screen.getByRole('button', { name: 'matter-bridge.buttons.part-details(name=Board)' }))
      .toHaveAttribute('aria-expanded', 'false');
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(factIn(document.body, 'matter-bridge.labels.fact-short-id')).toBe(shortIdOf(1, 2));

    fireEvent.click(toggle());
    expect(screen.queryByText('matter-bridge.labels.fact-short-id')).not.toBeInTheDocument();
  });

  it('hands the part to the page from the foot of its details', () => {
    const onOpenInConfigurator = vi.fn();
    showCard(makeParts([FIRST, SECOND]), { onOpenInConfigurator });

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.part-details(name=Socket 2)' }));
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.open-configurator' }));

    expect(onOpenInConfigurator).toHaveBeenCalledWith(SECOND);
  });

  it('opens the first part in the configurator from its device name', () => {
    const onOpenInConfigurator = vi.fn();
    showCard(makeParts([PROBE]), { onOpenInConfigurator });
    const device = screen.getByRole('button', { name: 'Sensor' });

    fireEvent.click(device);

    expect(onOpenInConfigurator).toHaveBeenCalledWith(PROBE);
    expect(device).toHaveAttribute('title', 'matter-bridge.labels.open-device(name=Sensor)');
    // The details are opened by the button of the row and by nothing else.
    expect(screen.getByRole('button', { name: 'matter-bridge.buttons.part-details(name=Probe)' }))
      .toHaveAttribute('aria-expanded', 'false');
  });

  it('leads from the name of a hand-made copy to the copy', () => {
    const onOpenInConfigurator = vi.fn();
    showCard(makeParts([CLIMATE_TEMPERATURE, CLIMATE_HUMIDITY, CLIMATE_COPY, CLIMATE_COPY_HUMIDITY]), {
      onOpenInConfigurator,
    });

    // The second device of that name is the copy.
    fireEvent.click(screen.getAllByRole('button', { name: /^Климат в гостиной/ })[1]);

    expect(onOpenInConfigurator).toHaveBeenCalledWith(CLIMATE_COPY);
  });
});

describe('DevicesCard, the table and the list', () => {
  const COLUMNS = [
    'matter-bridge.labels.column-name', 'matter-bridge.labels.column-part', 'matter-bridge.labels.column-passed',
    'matter-bridge.labels.column-actions',
  ];
  const COLUMNS_WITH_APPS = [
    'matter-bridge.labels.column-name', 'matter-bridge.labels.column-part', 'matter-bridge.labels.column-passed',
    'matter-bridge.labels.column-apps', 'matter-bridge.labels.column-actions',
  ];

  it.each([
    ['no app is paired', [], COLUMNS],
    ['an app is paired', [makeFabric(1, 'Yandex')], COLUMNS_WITH_APPS],
  ])('gives the table its columns when %s', (_when, fabrics, columns) => {
    showCard(makeParts([makePart(1)]), { fabrics });

    expect(screen.getAllByRole('columnheader').map((column) => column.textContent)).toEqual(columns);
  });

  it('lists the parts on a phone instead of drawing a table', () => {
    mobile.is = true;
    showCard(makeParts([makePart(1, 1, { name: 'Kitchen socket' })]));

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Kitchen socket')).toBeInTheDocument();
  });
});

describe('DevicesCard, the name of a part', () => {
  const OWN = makePart(1, 2, { name: 'Ceiling' });
  const AS_DEVICE = makePart(1, 1, { name: 'Hall', as_device: true, device: { name: 'Hall' } });
  const DERIVED = makePart(1, 2, { name: 'Hall 2', derived: true, device: { name: 'Hall' } });
  const OF_NAMELESS = makePart(1, 2, {
    name: `Device ${tailOf(1)} 2`, derived: true, device: { name: `Device ${tailOf(1)}`, derived: true },
  });

  it.each([
    ['the name it was given', OWN, { name: 'Ceiling', isQuiet: false }],
    ['no name when it is called as its device', AS_DEVICE, null],
    ['the name the bridge made after its device, quieter', DERIVED, { name: 'Hall 2', isQuiet: true }],
    ['that name in the words of the page for a device with none', OF_NAMELESS, {
      name: `matter-bridge.labels.device-unnamed(tail=${tailOf(1)}) 2`, isQuiet: true,
    }],
  ])('says %s', (_what, part, said) => {
    showCard(makeParts([part]));

    expect(nameOf()).toEqual(said);
  });

  it('calls a nameless device in page words, not bridge words', () => {
    showCard(makeParts([makePart(1, 1, {
      name: `Device ${tailOf(1)}`, as_device: true, device: { name: `Device ${tailOf(1)}`, derived: true },
    })]));

    expect(screen.getByRole('button', { name: `matter-bridge.labels.device-unnamed(tail=${tailOf(1)})` }))
      .toBeInTheDocument();
    expect(screen.queryByText(`Device ${tailOf(1)}`)).not.toBeInTheDocument();
  });
});

describe('DevicesCard, an empty list and what stands under the card', () => {
  it.each([
    ['nothing is picked in the configurator', 0, false, 'matter-bridge.labels.devices-empty'],
    ['the bridge skipped every picked device', 2, false, 'matter-bridge.labels.devices-none-read'],
    ['the config is not read', 0, true, 'matter-bridge.labels.devices-unread'],
  ] as const)('says, with no part to list, that %s', (_what, skipped, isUnread, said) => {
    showCard(makeParts([], { skipped }), { isUnread });

    expect(screen.getByText(said)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  // A broken file leaves the last good parts.
  it('draws the parts it still has while the config is unread', () => {
    showCard(makeParts([makePart(1, 1, { name: 'Kitchen socket' })]), { isUnread: true });

    expect(screen.getByText('Kitchen socket')).toBeInTheDocument();
    expect(screen.queryByText('matter-bridge.labels.devices-unread')).not.toBeInTheDocument();
  });

  it.each([
    ['none was skipped', 0, 'matter-bridge.labels.devices-hint matter-bridge.labels.devices-link.'],
    [
      'some were skipped', 3,
      'matter-bridge.labels.devices-skipped(count=3) matter-bridge.labels.devices-hint '
        + 'matter-bridge.labels.devices-link.',
    ],
  ])('counts skipped devices under the card when %s, linking the configurator', (
    _when, skipped, said,
  ) => {
    showCard(makeParts([makePart(1)], { skipped }));

    const link = screen.getByRole('link', { name: 'matter-bridge.labels.devices-link' });
    expect(link).toHaveAttribute('href', '/configurator');
    expect(textAround(link)).toBe(said);
  });
});
