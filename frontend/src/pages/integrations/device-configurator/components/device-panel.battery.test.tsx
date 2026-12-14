// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/device-configurator';
import { devicesStore, type Cell } from '@/stores/devices';
import { render, screen } from '@/test/render';
import { DevicePanel } from './device-panel';

const cell = (id: string) => ({ id, controlId: id.split('/')[1], name: id }) as Cell;
const CELLS: Record<string, Cell[]> = {
  'zb-button': [cell('zb-button/action'), cell('zb-button/battery')],
  'rule-button': [cell('rule-button/press')],
};

vi.mock('../utils', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  listDevices: () => Object.keys(CELLS),
  deviceControls: (deviceId: string) => CELLS[deviceId] ?? [],
  classifyCell: ({ controlId }: Cell) => ({ cls: controlId === 'battery' ? 'battery' : 'press', units: '' }),
  liveControls: { meta: () => ({ type: 'pushbutton' }) },
}));
vi.mock('./role-select', () => ({
  RoleSelect: ({ role }: any) => <span>{`role ${role}`}</span>,
}));
vi.mock('./zone-field', () => ({ ZoneField: () => null }));
vi.mock('./type-choice', () => ({ TypeChoice: () => null }));

beforeEach(() => {
  vi.spyOn(devicesStore.cells, 'get')
    .mockImplementation((key) => Object.values(CELLS).flat().find(({ id }) => id === key));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('DevicePanel battery role', () => {
  it.each([
    ['offers it for a button whose device has a battery', 'zb-button/action', true],
    ['hides it for a button whose device has none, though another device on the controller has', 'rule-button/press',
      false],
  ])('%s', (_title, press, isShown) => {
    runInAction(() => {
      configuratorStore.devices = [{
        id: 'new:1', name: 'Кнопка', zoneId: '', rows: [{ type: 'sensor.button', name: '', bind: { press } }],
      }];
      configuratorStore.selection = { id: 'new:1' };
    });
    render(<DevicePanel item={configuratorStore.devices[0]} onAddRows={vi.fn()} />);

    expect([!!screen.queryByText('role press'), !!screen.queryByText('role battery')]).toEqual([true, isShown]);
  });
});
