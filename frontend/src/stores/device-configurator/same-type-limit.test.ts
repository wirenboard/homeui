import { live, status, stubBackend } from '@/test/configurator-backend';
import ConfiguratorStore from './configurator-store';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

const part = (type: string, role: string, key: string) => ({ type, name: key, bind: { [role]: key } });
const switches = (count: number) =>
  Array.from({ length: count }, (_, index) => part('switch.relay', 'on_off', `r/K${index}`));

describe('Parts of one type in a device', () => {
  it('marks a device over 10 parts of one type and refuses to save it, '
    + 'counting neither the other types nor the draft parts', async () => {
    const posts = stubBackend({ status: [status({ modified_at: 1 })] });
    const store = new ConfiguratorStore();
    const panel = store.addDevice('Щит', [
      ...switches(10),
      ...Array.from({ length: 5 }, (_, index) => part('socket', 'on_off', `o/K${index}`)),
      { type: 'switch.relay', name: 'Черновик', bind: {} },
    ]);

    expect(store.partLimits.crowdedTypes.size).toBe(0);

    store.addRows(panel, [part('switch.relay', 'on_off', 'r/K10')]);
    expect(Array.from(store.partLimits.crowdedTypes)).toEqual([[panel.id, ['switch.relay']]]);
    await expect(store.save(live, async () => true)).rejects.toThrow('Too many');
    expect(posts).toEqual([]);
  });
});
