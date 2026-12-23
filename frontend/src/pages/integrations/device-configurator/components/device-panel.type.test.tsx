// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/device-configurator';
import { render, screen } from '@/test/render';
import { typeName } from '../utils';
import { DevicePanel } from './device-panel';

vi.mock('./role-select', () => ({ RoleSelect: () => null }));
vi.mock('./zone-field', () => ({ ZoneField: () => null }));

describe('DevicePanel part type', () => {
  it('shows the type of a part whose channel is not chosen yet', () => {
    runInAction(() => {
      configuratorStore.devices = [{
        id: 'new:1', name: 'Розетка', zoneId: '', rows: [{ type: 'socket', name: '', bind: {} }],
      }];
      configuratorStore.selection = { id: 'new:1' };
    });
    render(<DevicePanel item={configuratorStore.devices[0]} onAddRows={vi.fn()} />);

    expect(screen.getByRole('group', { name: /configurator\.labels\.type/ }).textContent).toContain(typeName('socket'));
  });
});
