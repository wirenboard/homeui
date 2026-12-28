// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, MAX_PARTS } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DeviceList } from './device-list';

vi.mock('@wirenboard/ui-kit/icons', async (importOriginal) => ({
  ...await importOriginal<object>(),
  PlusIcon: () => null,
}));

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
  it.each([
    ['puts devices under headings of their zones by name, the ones without a zone last',
      ['Кухня', '', 'Коридор', 'Кухня'], [
        ['Коридор', ['Устройство 2']],
        ['Кухня', ['Устройство 0', 'Устройство 3']],
        ['configurator.labels.no-zone', ['Устройство 1']],
      ]],
    ['shows a plain list without headings when no device has a zone',
      ['', ''], [[null, ['Устройство 0', 'Устройство 1']]]],
  ])('%s', (_title, groups, expected) => {
    show(groups);

    expect(sections()).toEqual(expected);
  });

  it('selects a device by a click in the tree, ignores a click on a zone '
    + 'and opens the overview from the first item', () => {
    const onSelect = vi.fn();
    const onOverview = vi.fn();
    runInAction(() => {
      configuratorStore.zones = [{ id: 'Кухня', name: 'Кухня' }];
      configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: 'Кухня', rows: [] }];
    });
    render(<DeviceList onOverview={onOverview} onSelect={onSelect} />);

    fireEvent.click(screen.getByText('Кухня'));
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Лампа'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(configuratorStore.selection).toEqual({ id: 'd0' });

    fireEvent.click(screen.getByText('devices.labels.all-devices'));
    expect(onOverview).toHaveBeenCalledTimes(1);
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

  it('removes another device only after the confirmation and keeps the open one', () => {
    const onSelect = vi.fn();
    runInAction(() => {
      configuratorStore.devices = [lamp, { ...lamp, id: 'd1', name: 'Бра' }];
      configuratorStore.select({ id: 'd0' });
    });
    render(<DeviceList onSelect={onSelect} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'configurator.buttons.remove-device' })[1]);
    expect(configuratorStore.devices).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.remove' }));

    expect(configuratorStore.devices.map((device) => device.id)).toEqual(['d0']);
    expect(configuratorStore.selection).toEqual({ id: 'd0' });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('marks duplicate names and lists every problem of an incomplete device in one icon, '
    + 'leaving a fine device unmarked', () => {
    runInAction(() => {
      configuratorStore.devices = [lamp, { ...lamp, id: 'd1' }, { ...lamp, id: 'd2', name: 'Бра' }, {
        ...lamp,
        id: 'd3',
        name: 'Торшер',
        rows: [
          { pid: 1, name: '', type: 'switch.relay', bind: {} },
          { pid: 2, name: '', type: 'switch.relay', bind: { on_off: 'ghost/K1' } },
        ],
      }];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    expect(screen.getAllByRole('img').map((icon) => icon.getAttribute('aria-label'))).toEqual([
      'configurator.labels.name-duplicate',
      'configurator.labels.name-duplicate',
      'configurator.labels.incomplete, configurator.labels.not-found',
    ]);
  });

  it('marks the device with more parts than a device takes, so it is found without opening each one', () => {
    const parts = (count: number) => Array.from({ length: count }, (_, index) => ({
      pid: index + 1, name: `K${index}`, type: 'switch.relay', bind: { on_off: `ghost/K${index}` },
    }));
    runInAction(() => {
      configuratorStore.devices = [
        { ...lamp, rows: parts(MAX_PARTS) }, { ...lamp, id: 'd1', name: 'Щит', rows: parts(MAX_PARTS + 1) },
      ];
    });
    render(<DeviceList onSelect={vi.fn()} />);

    expect(screen.getAllByRole('img').map((icon) => icon.getAttribute('aria-label'))).toEqual([
      'configurator.labels.not-found',
      'configurator.labels.too-many-parts, configurator.labels.not-found',
    ]);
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
    const input = screen.getByRole('textbox', { name: 'configurator.labels.zone' });
    const accept = () => screen.getByRole('button', { name: 'configurator.buttons.rename' }) as HTMLButtonElement;

    fireEvent.change(input, { target: { value: 'антресоль' } });
    expect(accept().disabled).toBe(true);
    expect(screen.getByText('configurator.labels.zone-name-taken')).toBeTruthy();

    fireEvent.change(input, { target: { value: 'Кухня-столовая' } });
    fireEvent.click(accept());

    expect(configuratorStore.zoneName(KITCHEN)).toBe('Кухня-столовая');
  });

  it.each([
    ['hides empty zones while searching', 'Лампа', [{ id: 'd0', name: 'Лампа', zoneId: KITCHEN, rows: [] }], ['Кухня']],
    ['shows the tree with an empty zone when there are no devices yet', '', [], ['Антресоль', 'Кухня']],
  ])('%s', (_title, query, devices, visible) => {
    runInAction(() => {
      configuratorStore.zones = [{ id: KITCHEN, name: 'Кухня' }, { id: EMPTY, name: 'Антресоль' }];
      configuratorStore.devices = devices;
    });
    render(<DeviceList query={query} onSelect={vi.fn()} />);

    expect(Array.from(document.querySelectorAll('.configurator-treeGroup')).map((group) => group.textContent))
      .toEqual(visible);
  });
});
