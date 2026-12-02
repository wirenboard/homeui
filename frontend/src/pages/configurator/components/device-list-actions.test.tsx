// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DeviceList } from './device-list';

const lamp = { id: 'd0', name: 'Лампа', zoneId: '', adapterSettings: {}, rows: [] };

describe('DeviceList actions', () => {
  beforeEach(() => {
    runInAction(() => {
      configuratorStore.zones = [];
      configuratorStore.devices = [lamp];
      configuratorStore.select({ id: 'd0' });
    });
  });

  it('opens the overview from the first tree item, which is highlighted while the overview is shown', () => {
    const onOverview = vi.fn(() => configuratorStore.showOverview());
    const { rerender } = render(<DeviceList onOverview={onOverview} onSelect={vi.fn()} />);

    fireEvent.click(screen.getByText('configurator.labels.all-devices'));
    rerender(<DeviceList onOverview={onOverview} onSelect={vi.fn()} />);

    expect(onOverview).toHaveBeenCalledTimes(1);
    expect(screen.getByText('configurator.labels.all-devices').closest('[role="treeitem"]').className)
      .toContain('tree-itemActive');
  });

  it('removes another device only after the confirmation and keeps the open one, without an overview item', () => {
    const onSelect = vi.fn();
    runInAction(() => {
      configuratorStore.devices = [lamp, { ...lamp, id: 'd1', name: 'Бра' }];
      configuratorStore.select({ id: 'd0' });
    });
    render(<DeviceList onSelect={onSelect} />);

    expect(screen.queryByText('configurator.labels.all-devices')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'configurator.buttons.remove-device' })[1]);
    expect(configuratorStore.devices).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.remove' }));

    expect(configuratorStore.devices.map((device) => device.id)).toEqual(['d0']);
    expect([configuratorStore.selection, configuratorStore.isOverview]).toEqual([{ id: 'd0' }, false]);
    expect(onSelect).not.toHaveBeenCalled();
  });
  it('marks a duplicate name with a warning icon that names it and leaves a fine device unmarked', () => {
    runInAction(() => {
      configuratorStore.devices = [lamp, { ...lamp, id: 'd1' }, { ...lamp, id: 'd2', name: 'Бра' }];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    expect(screen.getAllByRole('img', { name: 'configurator.labels.name-duplicate' })).toHaveLength(2);
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('lists every problem of a device in one red icon when a part is incomplete', () => {
    runInAction(() => {
      configuratorStore.devices = [{
        ...lamp,
        rows: [
          { did: 10, name: '', type: 'switch', bind: {} },
          { did: 11, name: '', type: 'switch', bind: { on_off: 'ghost/K1' } },
        ],
      }];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    const icon = screen.getByRole('img', { name: 'configurator.labels.incomplete, configurator.labels.not-found' });
    expect(icon.getAttribute('class')).toContain('configurator-warnIconDanger');
  });
});
