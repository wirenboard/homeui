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

  it('has no overview item without the handler and removes a device by its trash without selecting it', () => {
    const onRemove = vi.fn();
    const onSelect = vi.fn();
    render(<DeviceList onRemove={onRemove} onSelect={onSelect} />);

    expect(screen.queryByText('configurator.labels.all-devices')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.remove-device' }));

    expect(onRemove).toHaveBeenCalledWith(lamp);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('marks a problem with a warning icon that names it, and nothing for a device that is only changed', () => {
    runInAction(() => {
      configuratorStore.devices = [lamp, { ...lamp, id: 'd1' }, { ...lamp, id: 'd2', name: 'Бра' }];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    expect(screen.getAllByRole('img', { name: 'configurator.labels.name-duplicate' })).toHaveLength(2);
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });
});
