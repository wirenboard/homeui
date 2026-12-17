// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Device } from '@/stores/device-configurator';
import { act, render, screen, waitFor } from '@/test/render';
import { DevicePanel } from './device-panel';

const SENSOR: Device = {
  id: 'new:1', name: 'Leak sensor', zoneId: '', rows: [{ name: '', type: 'sensor.water_leak', bind: {} }],
};

const show = (isJustAdded?: boolean) => {
  runInAction(() => {
    configuratorStore.devices = [SENSOR];
    configuratorStore.selection = { id: SENSOR.id };
  });
  render(<DevicePanel item={SENSOR} isJustAdded={isJustAdded} onAddRows={vi.fn()} />);
  return screen.getByRole('textbox', { name: 'configurator.labels.device-name' }) as HTMLInputElement;
};

describe('DevicePanel name of a just added device', () => {
  it('focuses the name of a just added device with its text selected, to be typed over', async () => {
    const name = show(true);

    await waitFor(() => expect(document.activeElement).toBe(name));
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'Leak sensor'.length]);
  });

  it('leaves the focus alone for a device picked in the list', async () => {
    const name = show();
    await act(() => new Promise((resolve) => setTimeout(resolve)));

    expect(document.activeElement).not.toBe(name);
  });
});
