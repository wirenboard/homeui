// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/configurator';
import { fireEvent, render, screen } from '@/test/render';
import { DeviceList } from './device-list';

vi.mock('@/assets/icons/plus.svg', () => ({ default: () => null }));

const show = (groups: string[]) => {
  runInAction(() => {
    configuratorStore.zones = Array.from(new Set(groups.filter(Boolean))).map((name) => ({ id: name, name }));
    configuratorStore.devices = groups.map((group, index) => ({
      id: `d${index}`, name: `Устройство ${index}`, zoneId: group, adapterSettings: { matter: true }, rows: [],
    }));
  });
  render(<DeviceList onSelect={vi.fn()} />);
};

// Ветки дерева верхнего уровня: заголовок группы (null у плоского списка) и устройства в ней.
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
      configuratorStore.devices = [{ id: 'd0', name: 'Лампа', zoneId: 'Кухня', adapterSettings: {}, rows: [] }];
    });
    render(<DeviceList onSelect={onSelect} />);

    fireEvent.click(screen.getByText('Кухня'));
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Лампа'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(configuratorStore.selection).toEqual({ id: 'd0' });
  });
});
