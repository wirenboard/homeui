// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DevicePanel } from './device-panel';

vi.mock('./role-select', () => ({ RoleSelect: () => null }));
vi.mock('./zone-field', () => ({ ZoneField: () => null }));
vi.mock('./type-choice', () => ({ TypeChoice: () => null }));

describe('DevicePanel name fields', () => {
  it('take at most 16 characters for the device name and for a part name being edited', () => {
    runInAction(() => {
      configuratorStore.devices = [{
        id: 'new:1', name: 'Щит', zoneId: '', rows: [{ type: 'switch.relay', name: 'Насос', bind: {} }],
      }];
      configuratorStore.selection = { id: 'new:1' };
    });
    const { container } = render(<DevicePanel item={configuratorStore.devices[0]} onAddRows={vi.fn()} />);
    const limits = () => Array.from(container.querySelectorAll('input:not([type=checkbox])'))
      .map((input) => (input as HTMLInputElement).maxLength);

    expect(limits()).toEqual([16]);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.edit-part-name' }));
    expect(limits()).toEqual([16, 16]);
  });
});
