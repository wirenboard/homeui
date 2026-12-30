import { autorun } from 'mobx';
import DevicesStore from '@/stores/devices/devices-store';
import { mqttClientMock } from '@/test/mocks/services';
import type { WidgetCell } from './types';
import { expandWidgetCells, WHOLE_DEVICE_CELL_TYPE } from './widget-cells';

vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('@/i18n/config', () => ({ default: { language: 'en' } }));

const wholeDevice: WidgetCell = { id: 'errors', name: 'Errors', type: WHOLE_DEVICE_CELL_TYPE, extra: {} };

describe('expandWidgetCells', () => {
  let store: DevicesStore;

  const receive = (topic: string, payload: string) => {
    mqttClientMock.addStickySubscription.mock.calls[0][1]({ topic: `/devices/${topic}`, payload });
  };
  const addAlarm = (id: string, meta: Record<string, unknown> = {}) => {
    receive(`errors/controls/${id}/meta`, JSON.stringify({ type: 'alarm', ...meta }));
    receive(`errors/controls/${id}`, '1');
  };
  const removeControl = (id: string) => {
    receive(`errors/controls/${id}/meta`, '');
    receive(`errors/controls/${id}`, '');
  };
  const expandedIds = (widgetCells: WidgetCell[]) =>
    expandWidgetCells(widgetCells, store.devices).map((cell) => cell.id);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('requestAnimationFrame', undefined);
    store = new DevicesStore();
    receive('errors/meta', JSON.stringify({ driver: 'wb-rules', title: { en: 'Errors' } }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('follows the controls the device gets and loses while the widget is shown', () => {
    const shown: string[][] = [];
    const dispose = autorun(() => {
      shown.push(expandedIds([wholeDevice]));
    });

    addAlarm('leak');
    addAlarm('smoke');
    removeControl('leak');
    removeControl('smoke');
    addAlarm('leak');
    dispose();

    expect(shown.filter((ids, i) => ids.join() !== shown[i - 1]?.join())).toEqual([
      [],
      ['errors/leak'],
      ['errors/leak', 'errors/smoke'],
      ['errors/smoke'],
      [],
      ['errors/leak'],
    ]);
  });

  test('takes names and types from the device, and the read-only flag from the widget entry', () => {
    addAlarm('leak', { title: { en: 'Leak in the bathroom' } });

    expect(expandWidgetCells([{ ...wholeDevice, readOnly: true }], store.devices)).toEqual([
      { id: 'errors/leak', name: 'Leak in the bathroom', type: 'alarm', readOnly: true, extra: {} },
    ]);
  });

  test('orders controls as the device does and skips hidden ones', () => {
    addAlarm('second', { order: 2 });
    addAlarm('hidden', { order: 3, hidden: true });
    addAlarm('first', { order: 1 });

    expect(expandedIds([wholeDevice])).toEqual(['errors/first', 'errors/second']);
  });

  test('keeps other entries in place and does not repeat a control listed on its own', () => {
    addAlarm('leak');
    addAlarm('smoke');
    const separator: WidgetCell = { id: 'separator1', name: 'Section', type: 'separator', extra: {} };
    const leak: WidgetCell = { id: 'errors/leak', name: 'My leak', type: 'alarm', extra: {} };

    const result = expandWidgetCells([separator, wholeDevice, leak], store.devices);

    expect(result.map((cell) => cell.id)).toEqual(['separator1', 'errors/smoke', 'errors/leak']);
    expect(result[0]).toBe(separator);
    expect(result[2]).toBe(leak);
  });

  test('leaves the entry of an unknown device as is', () => {
    const unknown = { ...wholeDevice, id: 'gone' };

    expect(expandWidgetCells([unknown], store.devices)).toEqual([unknown]);
  });
});
