// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DeviceList } from './device-list';

vi.mock('@/assets/icons/plus.svg', () => ({ default: () => null }));

const KITCHEN = '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93';
const EMPTY = '9a1c2b3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

const show = () => {
  const onSelect = vi.fn();
  runInAction(() => {
    configuratorStore.zones = [{ id: KITCHEN, name: 'Кухня' }, { id: EMPTY, name: 'Антресоль' }];
    configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: KITCHEN, adapterSettings: {}, rows: [] }];
  });
  render(<DeviceList onSelect={onSelect} />);
  return onSelect;
};

describe('DeviceList zones', () => {
  it('shows an empty zone with a remove button that a zone with devices does not have', () => {
    const onSelect = show();
    expect(screen.getByText('Антресоль')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'configurator.buttons.remove-zone' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.remove-zone' }));

    expect(configuratorStore.zones.map((zone) => zone.id)).toEqual([KITCHEN]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('renames a zone in the dialog and keeps the accept button off for a taken name', () => {
    show();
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
      configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: KITCHEN, adapterSettings: {}, rows: [] }];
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
