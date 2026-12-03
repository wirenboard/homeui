// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import {
  DEVICES, CLIMATE_HUMIDITY, NAMELESS_SOCKET, NAMELESS_SOCKET_SECOND,
} from '../fixtures';
import { DevicesCard } from './devices-card';

const YANDEX = { index: 1, vendor_id: 4911, label: { source: 'admin', text: 'Yandex' } };

const TOGGLE = { name: 'matter.buttons.part-details' };

const show = (onOpenInConfigurator = vi.fn()) => render(
  <DevicesCard parts={DEVICES} fabrics={[YANDEX] as any} onOpenInConfigurator={onOpenInConfigurator} />,
);

const rowOf = (text: string) => screen.getByText(text).closest('tr');

/** The list of /status in the shape of the config format 0.6 (Р90): a row is a part, `card` its device. */
describe('DevicesCard over the parts of the devices of the configurator', () => {
  it('names a device of two parts once, and a part with no name of its own by its type alone', () => {
    show();

    expect(screen.getAllByRole('button', { name: 'Климат в гостиной' })).toHaveLength(1);
    const [device, part] = Array.from(rowOf('Влажность у окна').querySelectorAll('td'));
    expect(device.textContent).toBe('');
    expect(part.textContent).toBe('Влажность у окнаconfigurator.types.sensor.humidity.name');
    const [first, firstPart] = Array.from(rowOf('22.5 °C').querySelectorAll('td'));
    expect(first.textContent).toBe('Климат в гостинойГостиная');
    expect(firstPart.textContent).toBe('configurator.types.sensor.temperature.name');
  });

  it('opens the details of one part and not of the other part of the same device', () => {
    show();
    const toggles = () => screen.getAllByRole('button', TOGGLE);

    fireEvent.click(toggles()[1]);

    expect(toggles().map((toggle) => toggle.getAttribute('aria-expanded')))
      .toEqual(['false', 'true', 'false', 'false', 'false', 'false', 'false', 'false']);
    expect(screen.getAllByText('matter.labels.section-channels')).toHaveLength(1);
  });

  it('hands the part to the page from the name of its device', () => {
    const onOpenInConfigurator = vi.fn();
    show(onOpenInConfigurator);

    fireEvent.click(screen.getByRole('button', { name: 'Климат в гостиной' }));

    expect(onOpenInConfigurator).toHaveBeenCalledWith(DEVICES.list[0]);
    expect(onOpenInConfigurator).not.toHaveBeenCalledWith(CLIMATE_HUMIDITY);
  });

  it('says a part held back from this version with its reason, drawn quiet', () => {
    show();

    const line = rowOf('Датчик дыма на кухне').querySelector('.matter-line');
    expect(line.textContent).toContain('matter.labels.reason-type_held');
    expect(line.classList.contains('matter-lineQuiet')).toBe(true);
  });

  it('calls a device with no name in the words of the page, not in the English of the bridge', () => {
    show();

    expect(screen.getByRole('button', { name: 'matter.labels.device-unnamed' })).toBeInTheDocument();
    expect(screen.queryByText(NAMELESS_SOCKET.name)).not.toBeInTheDocument();
    expect(screen.getByText('matter.labels.device-unnamed 2')).toBeInTheDocument();
    expect(screen.queryByText(NAMELESS_SOCKET_SECOND.name)).not.toBeInTheDocument();
  });

  it('tells apart the parts of a device with no names: the first by its device, the rest by their names', () => {
    const { container } = show();

    expect(screen.getAllByRole('button', { name: 'Тройная розетка' })).toHaveLength(1);
    const partColumn = Array.from(container.querySelectorAll('tr td:nth-child(2)')).map((cell) => cell.textContent);
    const outlet = 'configurator.types.outlet.name';
    expect(partColumn.slice(3, 6)).toEqual([outlet, `Тройная розетка 2${outlet}`, `Тройная розетка 3${outlet}`]);
    expect(partColumn.slice(6)).toEqual([outlet, `matter.labels.device-unnamed 2${outlet}`]);
  });
});
