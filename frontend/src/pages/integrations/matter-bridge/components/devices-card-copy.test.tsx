// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import {
  CLIMATE_COPY, CLIMATE_COPY_HUMIDITY, CLIMATE_HUMIDITY, CLIMATE_TEMPERATURE,
} from '../fixtures';
import { configuratorSelection } from '../utils';
import { DevicesCard } from './devices-card';

const LIST = [CLIMATE_TEMPERATURE, CLIMATE_HUMIDITY, CLIMATE_COPY, CLIMATE_COPY_HUMIDITY];

const show = (onOpenInConfigurator = vi.fn()) => render(
  <DevicesCard
    parts={{
      configured: LIST.length, exposed: 2, skipped: 0, config_error: null, list: LIST,
    }}
    fabrics={[]}
    onOpenInConfigurator={onOpenInConfigurator}
  />,
);

/** A device copied by hand in the file: its did another, its tail and so its tags the same (Р90). */
describe('DevicesCard with a device copied by hand', () => {
  it('draws every part of the copy grey and its reason, in the words of the page, with the triangle', () => {
    const { container } = show();

    const rows = Array.from(container.querySelectorAll('tbody tr'));
    expect(rows.map((row) => row.classList.contains('matter-rowOff'))).toEqual([false, false, true, true]);
    const lines = screen.getAllByText(/matter\.labels\.reason-tail_repeated/)
      .map((text) => text.closest('.matter-line'));
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.querySelector('svg.matter-sign'))).toBe(true);
  });

  it('leads from the name of the copy to the copy in the configurator, not to the device it copies', () => {
    const onOpenInConfigurator = vi.fn();
    show(onOpenInConfigurator);

    fireEvent.click(screen.getAllByRole('button', { name: CLIMATE_COPY.device.name })[1]);

    expect(onOpenInConfigurator).toHaveBeenCalledWith(CLIMATE_COPY);
    expect(configuratorSelection(CLIMATE_COPY)).toEqual({ id: `did:${CLIMATE_COPY.did}` });
    expect(configuratorSelection(CLIMATE_COPY)).not.toEqual(configuratorSelection(CLIMATE_TEMPERATURE));
  });
});
