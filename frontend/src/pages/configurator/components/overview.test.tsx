// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Adapter } from '@/stores/configurator';
import { fireEvent, render, screen } from '@/test/render';
import { Overview } from './overview';

const matter: Adapter = { id: 'matter', title: { en: 'Matter' }, active: true };

const show = (adapter: Adapter, onSelect = vi.fn()) => {
  runInAction(() => {
    configuratorStore.adapters = [adapter];
    configuratorStore.zones = [{ id: 'Коридор', name: 'Коридор' }];
    configuratorStore.devices = [
      { id: 'a', name: 'Розетка', zoneId: '', adapterSettings: { matter: true }, rows: [] },
      { id: 'b', name: 'Лампа', zoneId: 'Коридор', adapterSettings: { matter: false }, rows: [] },
    ];
  });
  render(<Overview onSelect={onSelect} />);
  return onSelect;
};

const rows = () => screen.getAllByRole('button').filter((row) => row.tagName === 'TR').map((row) => row.textContent);

describe('Overview', () => {
  it('lists devices by group with the adapter state of each: off in the config or on', () => {
    show(matter);

    expect(screen.getByRole('columnheader', { name: 'Matter' })).toBeTruthy();
    expect(rows()).toEqual([
      expect.stringMatching(/^ЛампаКоридор0configurator\.labels\.adapter-off$/),
      expect.stringMatching(/^Розетка0configurator\.labels\.adapter-on$/),
    ]);
  });

  it('marks an enabled device when the adapter service is stopped', () => {
    show({ ...matter, active: false });
    expect(rows()[1]).toContain('configurator.labels.adapter-service-stopped');
  });

  it('opens the device when its row is clicked', () => {
    const onSelect = show(matter);

    fireEvent.click(screen.getByText('Лампа'));

    expect(onSelect).toHaveBeenCalledWith('b');
  });

  it('sorts by the clicked column and reverses on the second click, empty groups stay at the bottom', () => {
    runInAction(() => {
      configuratorStore.adapters = [matter];
      configuratorStore.zones = [{ id: 'Спальня', name: 'Спальня' }, { id: 'Кухня', name: 'Кухня' }];
      configuratorStore.devices = [
        { id: 'a', name: 'Бра', zoneId: 'Спальня', adapterSettings: { matter: true }, rows: [] },
        { id: 'b', name: 'Акустика', zoneId: '', adapterSettings: { matter: false }, rows: [] },
        { id: 'c', name: 'Вентилятор', zoneId: 'Кухня', adapterSettings: { matter: true }, rows: [] },
      ];
    });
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

  it('shows only the devices that match the search by name or zone', () => {
    runInAction(() => {
      configuratorStore.adapters = [matter];
      configuratorStore.zones = [{ id: 'Коридор', name: 'Коридор' }];
      configuratorStore.devices = [
        { id: 'a', name: 'Розетка', zoneId: '', adapterSettings: { matter: true }, rows: [] },
        { id: 'b', name: 'Лампа', zoneId: 'Коридор', adapterSettings: { matter: false }, rows: [] },
      ];
    });
    const { rerender } = render(<Overview query="розет" onSelect={vi.fn()} />);
    expect(rows()).toEqual([expect.stringMatching(/^Розетка/)]);

    rerender(<Overview query=" коридор " onSelect={vi.fn()} />);
    expect(rows()).toEqual([expect.stringMatching(/^Лампа/)]);
  });
});
