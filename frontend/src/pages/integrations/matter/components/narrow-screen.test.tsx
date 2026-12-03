// @vitest-environment happy-dom
import { render, screen, fireEvent } from '@/test/render';
import {
  didOf, keyOf, shortIdOf, tailOf,
} from '../fixtures';
import { DevicesCard } from './devices-card';
import { FabricsCard } from './fabrics-card';

vi.mock('react-responsive', () => ({ useMediaQuery: () => true }));

const LAMP = {
  key: keyOf(10, 1),
  did: didOf(10),
  tag: shortIdOf(10, 1),
  pid: 1,
  name: 'Kitchen light',
  type: 'switch',
  zone: { id: 'z1', name: 'Kitchen' },
  roles: ['on_off'],
  exposed: true,
  reason_code: null,
  reason: null,
  channels: [{
    role: 'on_off', control: 'wb-mr6c_21/K1', status: 'ok', text: 'on',
  }],
  card: {
    did: didOf(10), tag: tailOf(10),
    name: 'wb-mr6c_21', unnamed: false, zone: { id: 'z1', name: 'Kitchen' }, parts: 1, first: true, last: true,
  },
};

const PROBE = {
  key: keyOf(11, 1),
  did: didOf(11),
  tag: shortIdOf(11, 1),
  pid: 1,
  name: 'Boiler',
  type: 'sensor.temperature',
  zone: null,
  roles: ['temperature'],
  exposed: true,
  reason_code: null,
  reason: null,
  channels: [{
    role: 'temperature', control: 'boiler/T1', status: 'ok', text: '21.5 °C',
  }],
  card: {
    did: didOf(11), tag: tailOf(11), name: 'Boiler', unnamed: false, zone: null, parts: 1, first: true, last: true,
  },
};

const ONLINE_FABRIC = {
  index: 1,
  adminFabricLabel: 'Yandex',
  vendor_id: 4660,
  online: true,
  label: { source: 'admin', text: 'Yandex' },
  overview: {
    link: { status: 'ok', word: 'online' },
    devices: {
      status: 'ok', kind: 'all', followed: 2, of: 2,
    },
    commands: { status: 'off', last_at: null },
  },
};

const devicesOf = (list: unknown[]) => ({
  configured: list.length, exposed: list.length, skipped: 0, config_error: null, list,
} as any);

describe('the Matter page on a phone', () => {
  // The fabric menu is a shared Popup, which renders through a portal into
  // <div class="floating"> that the app shell provides.
  beforeEach(() => {
    const floatingRoot = document.createElement('div');
    floatingRoot.className = 'floating';
    document.body.append(floatingRoot);
  });

  it('lists devices as stacked blocks, the same three a wide screen has in columns', () => {
    render(<DevicesCard parts={devicesOf([LAMP, PROBE])} onOpenInConfigurator={vi.fn()} />);

    expect(document.querySelector('table')).toBeNull();
    expect(screen.getByText('Kitchen light')).toBeInTheDocument();
    // No column for the device on a phone: it is a line over the name of its part.
    const device = screen.getByRole('button', { name: 'wb-mr6c_21 · Kitchen' });
    expect(device.compareDocumentPosition(screen.getByText('Kitchen light')) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
    expect(screen.getByText('configurator.types.switch.name')).toBeInTheDocument();
    expect(screen.getByText('configurator.types.sensor.temperature.name')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.state-on')).toBeInTheDocument();
    expect(screen.getByText('21.5 °C')).toBeInTheDocument();
  });

  it('opens the details of the device the operator tapped, and its card in the configurator from there', () => {
    const onOpenInConfigurator = vi.fn();
    render(<DevicesCard parts={devicesOf([LAMP, PROBE])} onOpenInConfigurator={onOpenInConfigurator} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'matter.buttons.part-details' })[1]);
    expect(screen.getByText('matter.labels.section-channels')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.open-configurator' }));
    expect(onOpenInConfigurator).toHaveBeenCalledWith(PROBE);
  });

  it('lists fabrics as stacked lines, naming the date instead of giving it its own column', () => {
    render(<FabricsCard fabrics={[ONLINE_FABRIC] as any} onAction={vi.fn()} />);

    expect(document.querySelector('table')).toBeNull();
    expect(screen.getByText('Yandex')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.status-online')).toBeInTheDocument();
    expect(
      screen.getByText('matter.labels.column-paired: matter.labels.paired-unknown'),
    ).toBeInTheDocument();
  });

  it('keeps the actions of a fabric reachable, which the clipped table did not', () => {
    render(<FabricsCard fabrics={[ONLINE_FABRIC] as any} onAction={vi.fn()} />);

    expect(screen.getByLabelText('matter.buttons.fabric-actions')).toBeInTheDocument();
  });

  it('says nothing is paired instead of drawing an empty list', () => {
    render(<FabricsCard fabrics={[]} onAction={vi.fn()} />);

    expect(screen.getByText('matter.labels.fabrics-empty')).toBeInTheDocument();
    expect(document.querySelector('.matter-rows')).toBeNull();
  });
});
