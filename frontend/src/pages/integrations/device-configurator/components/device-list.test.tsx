// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/integrations/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DeviceList } from './device-list';

vi.mock('@/assets/icons/plus.svg', () => ({ default: () => null }));

const show = (groups: string[]) => {
  runInAction(() => {
    configuratorStore.zones = Array.from(new Set(groups.filter(Boolean))).map((name) => ({ id: name, name }));
    configuratorStore.devices = groups.map((group, index) => ({
      id: `d${index}`, name: `Устройство ${index}`, zoneId: group, rows: [],
    }));
  });
  render(<DeviceList onSelect={vi.fn()} />);
};

// Top-level tree branches: group title (null for a flat list) and its devices.
const sections = () => {
  const top = Array.from(document.querySelectorAll('[role="tree"] > [role="treeitem"]'));
  if (!top.some((node) => node.querySelector('.configurator-treeGroup'))) {
    return [[null, top.map((node) => node.querySelector('.configurator-listTitle').textContent)]];
  }
  return top.map((node) => [
    node.querySelector('.configurator-treeGroup').textContent,
    Array.from(node.querySelectorAll('.configurator-listTitle')).map((title) => title.textContent),
  ]);
};

describe('DeviceList', () => {
  it('puts devices under headings of their groups by name, the ones without a group last', () => {
    show(['Кухня', '', 'Коридор', 'Кухня']);

    expect(sections()).toEqual([
      ['Коридор', ['Устройство 2']],
      ['Кухня', ['Устройство 0', 'Устройство 3']],
      ['configurator.labels.no-group', ['Устройство 1']],
    ]);
  });

  it('shows a plain list without headings when no device has a group', () => {
    show(['', '']);

    expect(sections()).toEqual([[null, ['Устройство 0', 'Устройство 1']]]);
  });

  it('selects a device by a click in the tree and ignores a click on a group', () => {
    const onSelect = vi.fn();
    runInAction(() => {
      configuratorStore.zones = [{ id: 'Кухня', name: 'Кухня' }];
      configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: 'Кухня', rows: [] }];
    });
    render(<DeviceList onSelect={onSelect} />);

    fireEvent.click(screen.getByText('Кухня'));
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Лампа'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(configuratorStore.selection).toEqual({ id: 'd0' });
  });
});

const lamp = { id: 'd0', name: 'Лампа', zoneId: '', rows: [] };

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
          { pid: 1, name: '', type: 'switch', bind: {} },
          { pid: 2, name: '', type: 'switch', bind: { on_off: 'ghost/K1' } },
        ],
      }];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    const icon = screen.getByRole('img', { name: 'configurator.labels.incomplete, configurator.labels.not-found' });
    expect(icon.getAttribute('class')).toContain('configurator-warnIconDanger');
  });
});

const KITCHEN = '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93';
const EMPTY = '9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

const showZones = () => {
  const onSelect = vi.fn();
  runInAction(() => {
    configuratorStore.zones = [{ id: KITCHEN, name: 'Кухня' }, { id: EMPTY, name: 'Антресоль' }];
    configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: KITCHEN, rows: [] }];
  });
  render(<DeviceList onSelect={onSelect} />);
  return onSelect;
};

describe('DeviceList zones', () => {
  it('shows an empty zone with a remove button that a zone with devices does not have', () => {
    const onSelect = showZones();
    expect(screen.getByText('Антресоль')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'configurator.buttons.remove-zone' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.remove-zone' }));

    expect(configuratorStore.zones.map((zone) => zone.id)).toEqual([KITCHEN]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('renames a zone in the dialog and keeps the accept button off for a taken name', () => {
    showZones();
    fireEvent.click(screen.getAllByRole('button', { name: 'configurator.buttons.rename-zone' })[1]);
    const input = screen.getByRole('textbox', { name: 'configurator.labels.group' });
    const accept = () => screen.getByRole('button', { name: 'configurator.buttons.rename' }) as HTMLButtonElement;

    fireEvent.change(input, { target: { value: 'антресоль' } });
    expect(accept().disabled).toBe(true);
    expect(screen.getByText('configurator.labels.zone-name-taken')).toBeTruthy();

    fireEvent.change(input, { target: { value: 'Кухня-столовая' } });
    fireEvent.click(accept());

    expect(configuratorStore.zoneName(KITCHEN)).toBe('Кухня-столовая');
    expect(configuratorStore.devices[0].zoneId).toBe(KITCHEN);
  });

  it('hides empty zones while searching', () => {
    runInAction(() => {
      configuratorStore.zones = [{ id: KITCHEN, name: 'Кухня' }, { id: EMPTY, name: 'Антресоль' }];
      configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: KITCHEN, rows: [] }];
    });
    render(<DeviceList query="Лампа" onSelect={vi.fn()} />);

    expect(screen.queryByText('Антресоль')).toBeNull();
    expect(screen.getByText('Кухня')).toBeTruthy();
  });

  it('shows the tree with an empty zone when there are no devices yet', () => {
    runInAction(() => {
      configuratorStore.zones = [{ id: EMPTY, name: 'Антресоль' }];
      configuratorStore.devices = [];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    expect(screen.getByText('Антресоль')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'configurator.buttons.remove-zone' })).toBeTruthy();
  });
});
