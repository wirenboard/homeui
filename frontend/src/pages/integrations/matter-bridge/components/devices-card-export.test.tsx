// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import {
  CLIMATE_HUMIDITY, CLIMATE_TEMPERATURE, didOf, HELD_SMOKE, PARTS,
} from '../fixtures';
import { DevicesCard } from './devices-card';

const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));

vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

// The two devices of the list in its order; the mock of react-i18next prints the key alone.
const switches = () => screen.getAllByRole('checkbox', { name: 'matter.labels.export-switch' }) as HTMLInputElement[];
const climate = () => switches()[0];
const smoke = () => switches()[1];

// Switched off, a device of a held type is said as switched off: the bridge says adapter_off first (Р88).
const SWITCHED_OFF = {
  ...HELD_SMOKE,
  reason_code: 'adapter_off',
  reason: 'this device is switched off for Matter',
  device: { ...HELD_SMOKE.device, exported: false },
};

const LIST = {
  ...PARTS,
  list: [CLIMATE_TEMPERATURE, CLIMATE_HUMIDITY, SWITCHED_OFF],
};

/**
 * The switch "give to Matter" of a device (Р92): one for a device, however many parts it has,
 * by its name; it shows what the bridge holds and is busy only while its own request is out.
 */
const WHERE = [['in the table', false], ['on a phone', true]] as const;

describe.each(WHERE)('DevicesCard, the switch of a device %s', (_where, isMobile) => {
  beforeEach(() => {
    mobile.is = isMobile;
  });

  it('stands once for a device of two parts, and shows exported as the bridge says it', () => {
    render(<DevicesCard parts={LIST} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} />);

    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(climate().checked).toBe(true);
    expect(smoke().checked).toBe(false);
  });

  it('asks for the opposite of what is held, by the did of the device, and opens nothing', () => {
    const onExport = vi.fn();
    const onOpen = vi.fn();
    render(<DevicesCard parts={LIST} onOpenInConfigurator={onOpen} onExport={onExport} />);

    fireEvent.click(climate());
    fireEvent.click(smoke());

    expect(onExport.mock.calls).toEqual([[didOf(12), false], [didOf(14), true]]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('is busy for each device whose request is on its way, and for no other', () => {
    render(
      <DevicesCard
        parts={LIST}
        exportingDids={new Set([didOf(12), didOf(14)])}
        onOpenInConfigurator={vi.fn()}
        onExport={vi.fn()}
      />,
    );

    expect(climate()).toBeDisabled();
    expect(smoke()).toBeDisabled();
  });

  it('says a failure at the device it was for, and leaves its switch free', () => {
    render(
      <DevicesCard
        parts={LIST}
        exportingDids={new Set([didOf(12)])}
        failedExportDid={didOf(14)}
        onOpenInConfigurator={vi.fn()}
        onExport={vi.fn()}
      />,
    );

    expect(screen.getAllByText('matter.labels.export-failed')).toHaveLength(1);
    expect(smoke()).not.toBeDisabled();
    expect(climate()).toBeDisabled();
  });

  it('has no switch where the page was given no way to throw it', () => {
    render(<DevicesCard parts={LIST} onOpenInConfigurator={vi.fn()} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});

describe('DevicesCard, the switch of a device on a phone', () => {
  beforeEach(() => {
    mobile.is = true;
  });

  // A label with an input inside a button is invalid, and a click on it would open the card.
  it('stands beside the button of the device, not in it', () => {
    render(<DevicesCard parts={LIST} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} />);

    const input = climate();
    expect(input.closest('button')).toBeNull();
    expect(input.closest('.matter-rowDeviceLine').querySelector('button.matter-rowDevice')).not.toBeNull();
  });
});
