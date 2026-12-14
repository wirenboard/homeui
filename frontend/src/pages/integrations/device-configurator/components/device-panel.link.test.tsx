// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore, type Device } from '@/stores/device-configurator';
import { act, render } from '@/test/render';
import { DevicePanel } from './device-panel';

const row = (pid: number, name: string) => ({ pid, name, type: 'switch.relay', bind: {} });
const LAMP: Device = { id: 'did:d1', did: 'd1', name: 'Лампа', zoneId: '', rows: [row(1, 'Свет'), row(2, 'Ночник')] };

const show = (pid?: number) => {
  runInAction(() => {
    configuratorStore.devices = [LAMP];
    configuratorStore.selection = { id: LAMP.id, ...(pid ? { pid } : {}) };
  });
  return render(<DevicePanel item={LAMP} onAddRows={vi.fn()} />);
};
const litRows = (container: HTMLElement) => [...container.querySelectorAll('.configurator-cardLit')];

describe('DevicePanel part of a link', () => {
  const { scrollIntoView } = Element.prototype;

  beforeEach(() => {
    vi.useFakeTimers();
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  it('lights up and brings into view the part of the link, and puts the light out after a moment', () => {
    const { container } = show(2);

    expect(litRows(container)).toHaveLength(1);
    expect(litRows(container)[0]).toHaveTextContent('Ночник');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledOnce();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(litRows(container)).toEqual([]);
  });

  it('lights up nothing when the link names no part', () => {
    const { container } = show();

    expect(litRows(container)).toEqual([]);
  });
});
