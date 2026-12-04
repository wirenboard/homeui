// @vitest-environment happy-dom
import { runInAction } from 'mobx';
import { configuratorStore } from '@/stores/integrations/device-configurator';
import { fireEvent, render, screen } from '@/test/render';
import { ZoneField } from './zone-field';

vi.mock('@/components/dropdown', () => ({
  Dropdown: ({ onChange }: any) => (
    <input onChange={(event) => onChange(event.target.value ? { value: event.target.value, label: '' } : null)} />
  ),
}));

const KITCHEN = '3f2b8c1e-6d4a-4b7e-9c2f-1a5e8d7b0c93';

const type = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });

describe('ZoneField', () => {
  it('passes the id of a chosen or same-named zone, creates a new one once and treats a blank entry as no zone', () => {
    runInAction(() => {
      configuratorStore.zones = [{ id: KITCHEN, name: 'Кухня' }];
    });
    const onChange = vi.fn();
    render(<ZoneField value="" onChange={onChange} />);

    type(KITCHEN);
    type(' кухня ');
    expect(onChange.mock.calls).toEqual([[KITCHEN], [KITCHEN]]);
    expect(configuratorStore.zones).toHaveLength(1);

    type('Балкон');
    const created = configuratorStore.zones.find((zone) => zone.name === 'Балкон');
    expect(onChange).toHaveBeenLastCalledWith(created.id);

    type('   ');
    expect(onChange).toHaveBeenLastCalledWith('');
    type('');
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(configuratorStore.zones).toHaveLength(2);
  });
});
