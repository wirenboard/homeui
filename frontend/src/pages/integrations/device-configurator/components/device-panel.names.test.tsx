// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type DeviceRow } from '@/stores/device-configurator';
import { devicesStore, type Cell } from '@/stores/devices';
import { fireEvent, render, screen } from '@/test/render';
import { defaultName, typeName } from '../utils';
import { DevicePanel } from './device-panel';

vi.mock('../utils', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  classifyCell: () => ({ cls: 'bin_rw', units: '' }),
  liveControls: { meta: () => ({ type: 'switch' }) },
}));
vi.mock('./role-select', () => ({
  RoleSelect: ({ role, onChange }: any) => (
    <button type="button" onClick={() => onChange('relay/K1')}>{`bind ${role}`}</button>
  ),
}));
vi.mock('./zone-field', () => ({ ZoneField: () => null }));
vi.mock('./type-choice', () => ({
  TypeChoice: ({ types, onChange }: any) => types.map((typeId: string) => (
    <button key={typeId} type="button" onClick={() => onChange(typeId)}>{`type ${typeId}`}</button>
  )),
}));

const K1 = { id: 'relay/K1', controlId: 'K1', name: 'K1' } as Cell;

const show = (row: DeviceRow) => {
  runInAction(() => {
    configuratorStore.devices = [{ id: 'new:1', name: 'Щит', zoneId: '', rows: [row] }];
    configuratorStore.selection = { id: 'new:1' };
  });
  const [item] = configuratorStore.devices;
  render(<DevicePanel item={item} onAddRows={vi.fn()} />);
  return item.rows[0];
};

beforeEach(() => {
  vi.spyOn(devicesStore.cells, 'get').mockImplementation((key) => (key === K1.id ? K1 : undefined));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DevicePanel part names', () => {
  it.each([
    ['names a part with the type name after its channel', typeName('switch.relay'),
      defaultName('switch.relay', K1, 'bin_rw')],
    ['keeps a typed name', 'Насос', 'Насос'],
  ])('on binding the main role %s', (_title, name, expected) => {
    const row = show({ type: 'switch.relay', name, bind: {} });

    fireEvent.click(screen.getByRole('button', { name: 'bind on_off' }));

    expect([row.bind.on_off, row.name]).toEqual(['relay/K1', expected]);
  });

  it.each([
    ['renames a part with the default name of the old type', defaultName('switch.relay', K1, 'bin_rw'),
      defaultName('light', K1, 'bin_rw')],
    ['keeps a typed name', 'Насос', 'Насос'],
  ])('on a type change %s', (_title, name, expected) => {
    const row = show({ type: 'switch.relay', name, bind: { on_off: K1.id } });

    fireEvent.click(screen.getByRole('button', { name: 'type light' }));

    expect([row.type, row.name]).toEqual(['light', expected]);
  });
});
