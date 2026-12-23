// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Connector, type ConnectorExposure, type Device } from '@/stores/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { exposureReason } from '../utils';
import { Overview } from './overview';

const matter: Connector = { id: 'matter', title: { en: 'Matter' } };
const okMatter: ConnectorExposure = {
  id: 'matter', state: 'ok', expose_new_devices: true,
  devices: { a: { exposure_enabled: true }, b: { exposure_enabled: false }, c: { exposure_enabled: true } },
};

const card = (did: string, name: string, zoneId = ''): Device => ({ id: `did:${did}`, did, name, zoneId, rows: [] });

const setUp = (devices: Device[], read: ConnectorExposure[] | null = [okMatter], connectors = [matter]) => {
  runInAction(() => {
    configuratorStore.connectors = connectors;
    configuratorStore.exposure.states = Object.fromEntries((read ?? []).map((item) => [item.id, item]));
    configuratorStore.exposure.reading = read ? 'read' : 'loading';
    configuratorStore.zones = [
      { id: 'Коридор', name: 'Коридор' }, { id: 'Спальня', name: 'Спальня' }, { id: 'Кухня', name: 'Кухня' },
    ];
    configuratorStore.devices = devices;
  });
};

const show = (read: ConnectorExposure[] | null = [okMatter], onSelect = vi.fn()) => {
  setUp([card('a', 'Розетка'), card('b', 'Лампа', 'Коридор')], read);
  render(<Overview onSelect={onSelect} />);
  return onSelect;
};

const rows = () => screen.getAllByRole('button').filter((row) => row.tagName === 'TR').map((row) => row.textContent);

describe('Overview', () => {
  it('lists devices by zone with the exposure switch of each, by the record of the connector', () => {
    show();

    expect(screen.getByRole('columnheader', { name: 'Matter' })).toBeTruthy();
    expect(rows()).toEqual([
      expect.stringMatching(/^ЛампаКоридор0configurator\.labels\.exposure-off$/),
      expect.stringMatching(/^Розетка0configurator\.labels\.exposure-on$/),
    ]);
  });

  it.each<[string, ConnectorExposure[] | null, [string, string | null]]>([
    ['a dash with the reason when the connector did not answer', [{ id: 'matter', state: 'stopped' }],
      [`—${exposureReason({ state: 'stopped' })}`, exposureReason({ state: 'stopped' })]],
    ['empty cells, without a loader, while the connectors have not answered', null, ['', null]],
  ])('shows %s', (_title, read, cell) => {
    show(read);

    expect(Array.from(document.querySelectorAll('.configurator-connectorState'))
      .map((state) => [state.textContent, state.getAttribute('title')]))
      .toEqual(Array(2).fill(cell));
    expect(screen.queryByRole('status', { hidden: true })).toBeNull();
  });

  it('has no column for a connector without the api', () => {
    show([{ id: 'matter', state: 'no_api' }]);

    expect(screen.queryByRole('columnheader', { name: 'Matter' })).toBeNull();
  });

  it('opens the device when its row is clicked', () => {
    const onSelect = show();

    fireEvent.click(screen.getByText('Лампа'));

    expect(onSelect).toHaveBeenCalledWith('did:b');
  });

  it('sorts by the clicked column, connectors as on then off, and reverses on the second click, '
    + 'empty zones stay at the bottom', () => {
    setUp(
      [card('a', 'Бра', 'Спальня'), card('b', 'Акустика'), card('c', 'Вентилятор', 'Кухня')],
      [{
        ...okMatter,
        devices: { a: { exposure_enabled: false }, b: { exposure_enabled: true }, c: { exposure_enabled: true } },
      }],
    );
    render(<Overview onSelect={vi.fn()} />);
    const names = () => screen.getAllByRole('button')
      .filter((row) => row.tagName === 'TR')
      .map((row) => row.querySelector('.configurator-overviewName').textContent);

    expect(names()).toEqual(['Вентилятор', 'Бра', 'Акустика']);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.labels.zone' }));
    expect(names()).toEqual(['Бра', 'Вентилятор', 'Акустика']);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.labels.device' }));
    expect(names()).toEqual(['Акустика', 'Бра', 'Вентилятор']);

    fireEvent.click(screen.getByRole('button', { name: 'Matter' }));
    expect(names()).toEqual(['Акустика', 'Вентилятор', 'Бра']);

    fireEvent.click(screen.getByRole('button', { name: 'Matter' }));
    expect(names()).toEqual(['Бра', 'Акустика', 'Вентилятор']);
  });
});
