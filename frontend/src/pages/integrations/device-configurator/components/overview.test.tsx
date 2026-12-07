// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Adapter, type AdapterExports, type Device } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { exportReason } from '../utils';
import { Overview } from './overview';

const matter: Adapter = { id: 'matter', title: { en: 'Matter' } };
const okMatter: AdapterExports = {
  id: 'matter', state: 'ok', export_new_devices: true,
  devices: { a: { enabled: true }, b: { enabled: false }, c: { enabled: true } },
};

const card = (did: string, name: string, zoneId = ''): Device => ({ id: `did:${did}`, did, name, zoneId, rows: [] });

const setUp = (devices: Device[], read: AdapterExports[] | null = [okMatter], adapters = [matter]) => {
  runInAction(() => {
    configuratorStore.adapters = adapters;
    configuratorStore.exports.states = Object.fromEntries((read ?? []).map((item) => [item.id, item]));
    configuratorStore.exports.reading = read ? 'read' : 'loading';
    configuratorStore.zones = [
      { id: 'Коридор', name: 'Коридор' }, { id: 'Спальня', name: 'Спальня' }, { id: 'Кухня', name: 'Кухня' },
    ];
    configuratorStore.devices = devices;
  });
};

const show = (read: AdapterExports[] | null = [okMatter], onSelect = vi.fn()) => {
  setUp([card('a', 'Розетка'), card('b', 'Лампа', 'Коридор')], read);
  render(<Overview onSelect={onSelect} />);
  return onSelect;
};

const rows = () => screen.getAllByRole('button').filter((row) => row.tagName === 'TR').map((row) => row.textContent);

describe('Overview', () => {
  it('lists devices by group with the adapter state of each, by the record of the adapter', () => {
    show();

    expect(screen.getByRole('columnheader', { name: 'Matter' })).toBeTruthy();
    expect(rows()).toEqual([
      expect.stringMatching(/^ЛампаКоридор0configurator\.labels\.adapter-off$/),
      expect.stringMatching(/^Розетка0configurator\.labels\.adapter-on$/),
    ]);
    expect(document.querySelectorAll('.configurator-adapterCheckOn')).toHaveLength(1);
  });

  it('shows a dash with the reason when the adapter did not answer', () => {
    show([{ id: 'matter', state: 'stopped' }]);
    const reason = exportReason({ state: 'stopped' });
    const states = () => Array.from(document.querySelectorAll('.configurator-adapterState'));
    expect(states().map((state) => [state.textContent, state.getAttribute('title')]))
      .toEqual(Array(2).fill([`—${reason}`, reason]));
  });

  it('leaves the cells empty, without a loader, while the adapters have not answered', () => {
    show(null);

    expect(Array.from(document.querySelectorAll('.configurator-adapterState')).map((state) => state.textContent))
      .toEqual(['', '']);
    expect(screen.queryByRole('status', { hidden: true })).toBeNull();
  });

  it('has no column for an adapter without the api', () => {
    show([{ id: 'matter', state: 'no_api' }]);

    expect(screen.queryByRole('columnheader', { name: 'Matter' })).toBeNull();
  });

  it('opens the device when its row is clicked', () => {
    const onSelect = show();

    fireEvent.click(screen.getByText('Лампа'));

    expect(onSelect).toHaveBeenCalledWith('did:b');
  });

  it('sorts by the clicked column and reverses on the second click, empty groups stay at the bottom', () => {
    setUp([card('a', 'Бра', 'Спальня'), card('b', 'Акустика'), card('c', 'Вентилятор', 'Кухня')]);
    render(<Overview onSelect={vi.fn()} />);
    const names = () => screen.getAllByRole('button')
      .filter((row) => row.tagName === 'TR')
      .map((row) => row.querySelector('.configurator-overviewName').textContent);

    expect(names()).toEqual(['Вентилятор', 'Бра', 'Акустика']);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.labels.group' }));
    expect(names()).toEqual(['Бра', 'Вентилятор', 'Акустика']);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.labels.device' }));
    expect(names()).toEqual(['Акустика', 'Бра', 'Вентилятор']);

    fireEvent.click(screen.getByRole('button', { name: 'Matter' }));
    expect(names()).toEqual(['Бра', 'Вентилятор', 'Акустика']);
  });

  it('sorts by an adapter column as on, then off', () => {
    const alice: Adapter = { id: 'alice', title: { en: 'Alice' } };
    setUp(
      [card('a', 'Бра'), card('b', 'Акустика'), card('c', 'Вентилятор')],
      [
        okMatter,
        { id: 'alice', state: 'ok', export_new_devices: false, devices: { a: { enabled: true } } },
      ],
      [matter, alice],
    );
    render(<Overview onSelect={vi.fn()} />);
    const names = () => screen.getAllByRole('button')
      .filter((row) => row.tagName === 'TR')
      .map((row) => row.querySelector('.configurator-overviewName').textContent);

    fireEvent.click(screen.getByRole('button', { name: 'Alice' }));
    expect(names()).toEqual(['Бра', 'Акустика', 'Вентилятор']);

    fireEvent.click(screen.getByRole('button', { name: 'Alice' }));
    expect(names()).toEqual(['Акустика', 'Вентилятор', 'Бра']);
  });

  it('shows only the devices that match the search by name or zone', () => {
    setUp([card('a', 'Розетка'), card('b', 'Лампа', 'Коридор')]);
    const { rerender } = render(<Overview query="розет" onSelect={vi.fn()} />);
    expect(rows()).toEqual([expect.stringMatching(/^Розетка/)]);

    rerender(<Overview query=" коридор " onSelect={vi.fn()} />);
    expect(rows()).toEqual([expect.stringMatching(/^Лампа/)]);
  });
});
