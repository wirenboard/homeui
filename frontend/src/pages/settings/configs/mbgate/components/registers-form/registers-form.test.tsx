// @vitest-environment happy-dom
import { type FormStore, createStore } from '@/components/json-editor/forms';
import { Translator } from '@/stores/json-schema-editor';
import { act, fireEvent, render, screen, within } from '@/test/render';
import { RegistersForm } from './registers-form';

const { media } = vi.hoisted(() => ({ media: { isMobile: false } }));

vi.mock('react-responsive', () => ({ useMediaQuery: () => media.isMobile }));

const bitProperties = {
  enabled: { type: 'boolean', title: 'Enabled', propertyOrder: 1 },
  topic: { type: 'string', title: 'Channel', readOnly: true, propertyOrder: 10 },
  unitId: { type: 'integer', title: 'Unit ID', minimum: 1, maximum: 255, propertyOrder: 20 },
  address: { type: 'integer', title: 'Address', minimum: 0, maximum: 65535, propertyOrder: 30 },
};

const wordProperties = {
  ...bitProperties,
  format: {
    type: 'string',
    title: 'Format',
    enum: ['signed', 'varchar'],
    options: { enum_titles: ['Signed', 'Text'] },
    propertyOrder: 40,
  },
  size: { type: 'integer', title: 'Size', minimum: -1, propertyOrder: 50 },
  scale: { type: 'number', title: 'Scale', propertyOrder: 70 },
  byteswap: { type: 'boolean', title: 'Byte swap', propertyOrder: 80 },
  wordswap: { type: 'boolean', title: 'Word swap', propertyOrder: 90 },
};

const makeSection = (title: string, properties: object) => ({
  type: 'array', title, items: { type: 'object', properties },
});

const makeBit = (topic: string, params = {}) => ({ enabled: true, topic, unitId: 1, address: 10, ...params });

const makeWord = (topic: string, params = {}) => ({
  ...makeBit(topic), format: 'signed', size: 2, scale: 1, byteswap: false, wordswap: false, ...params,
});

function renderForm(registers: Record<string, unknown[]>, isAllConfigured = false) {
  const onAdd = vi.fn();
  const store: FormStore = createStore(
    {
      type: 'object',
      properties: {
        coils: makeSection('Coils section', bitProperties),
        holdings: makeSection('Holdings section', wordProperties),
      },
    },
    new Translator(),
  );
  store.setValue({ coils: [], holdings: [], ...registers });
  render(<RegistersForm store={store} checkAllConfigured={() => isAllConfigured} onAdd={onAdd} />);
  return { store, onAdd };
}

const getRow = (control: string) => screen.getByText(control).closest('tr');
const getControls = () => screen.queryAllByRole('row').slice(1).map((row) => row.querySelector('div').textContent);
const openDrawer = (topic: string) => {
  fireEvent.click(screen.getByRole('button', { name: `common.buttons.edit ${topic}` }));
  return screen.getByRole('dialog');
};

describe('RegistersForm', () => {
  beforeEach(() => {
    media.isMobile = false;
  });

  test('shows a placeholder without filters when there are no channels', () => {
    renderForm({});

    expect(screen.getByText('mbgate.labels.no-channels')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  test('explains why there is nothing to add instead of the add button', () => {
    renderForm({ coils: [makeBit('dev/a')] }, true);

    expect(screen.getByText('mbgate.labels.no-controls')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  test('asks to add channels to the selected register type', () => {
    const { onAdd } = renderForm({});

    fireEvent.keyDown(screen.getByRole('combobox', { name: 'mbgate.buttons.add' }), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('option', { name: 'mbgate.labels.register-types.holdings' }));

    expect(onAdd).toHaveBeenCalledWith('holdings');
  });

  test('shows channels of all register types in one list sorted by topic', () => {
    renderForm({
      coils: [makeBit('dev/K10'), makeBit('dev/K2')],
      holdings: [makeWord('dev/K3', { unitId: 7, address: 500 })],
    });

    expect(getControls()).toEqual(['K2', 'K3', 'K10']);
    expect(getRow('K3')).toHaveTextContent('mbgate.labels.types.holdings7 : 500');
    expect(getRow('K2')).toHaveTextContent('mbgate.labels.types.coils1 : 10');
  });

  test('describes the data, mentioning only the options that are set', () => {
    renderForm({
      coils: [makeBit('dev/bit')],
      holdings: [
        makeWord('dev/plain'),
        makeWord('dev/tuned', { scale: 100, byteswap: true }),
        makeWord('dev/text', { format: 'varchar' }),
      ],
    });

    expect(getRow('bit')).toHaveTextContent('mbgate.labels.data.bit');
    expect(screen.getByText('Signed, mbgate.labels.data.bytes')).toBeInTheDocument();
    expect(screen.getByText('Signed, mbgate.labels.data.bytes, ×100, byte swap')).toBeInTheDocument();
    expect(screen.getByText('Text, mbgate.labels.data.registers')).toBeInTheDocument();
  });

  test('omits cleared numbers from the data', () => {
    renderForm({ holdings: [makeWord('dev/a')] });

    const drawer = openDrawer('dev/a');
    fireEvent.change(within(drawer).getByLabelText('Size'), { target: { value: '' } });
    fireEvent.change(within(drawer).getByLabelText('Scale'), { target: { value: '' } });

    expect(within(getRow('a')).getByText('Signed')).toBeInTheDocument();
  });

  test('filters channels by register type', () => {
    renderForm({ coils: [makeBit('dev/a')], holdings: [makeWord('dev/b'), makeWord('dev/c')] });

    fireEvent.click(screen.getByRole('button', { name: 'mbgate.labels.type-filters.holdings' }));
    expect(getControls()).toEqual(['b', 'c']);

    fireEvent.click(screen.getByRole('button', { name: 'mbgate.labels.all' }));
    expect(getControls()).toEqual(['a', 'b', 'c']);
  });

  test('applies the search and the register type together', () => {
    renderForm({ coils: [makeBit('dev/a')], holdings: [makeWord('dev/a1'), makeWord('dev/b')] });

    fireEvent.click(screen.getByRole('button', { name: 'mbgate.labels.type-filters.holdings' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dev/a' } });

    expect(getControls()).toEqual(['a1']);
    expect(screen.getByRole('button', { name: 'mbgate.labels.type-filters.holdings' }))
      .toHaveAttribute('aria-pressed', 'true');
  });

  test('searches channels by topic and address', () => {
    renderForm({ coils: [makeBit('Relay/K1'), makeBit('sensor/T', { address: 4321 })] });
    const search = screen.getByRole('searchbox');

    fireEvent.change(search, { target: { value: 'relay' } });
    expect(getControls()).toEqual(['K1']);

    fireEvent.change(search, { target: { value: '4321' } });
    expect(getControls()).toEqual(['T']);

    expect(screen.getByRole('status')).toHaveTextContent('mbgate.labels.found');

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(screen.getByText('common.labels.empty-search')).toBeInTheDocument();
  });

  test('keeps the drawer open when the edited channel stops matching the search', () => {
    const { store } = renderForm({ coils: [makeBit('dev/a', { address: 4321 }), makeBit('dev/b')] });

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '4321' } });
    fireEvent.change(within(openDrawer('dev/a')).getByLabelText('Address'), { target: { value: '5' } });

    expect(screen.getByRole('dialog')).toHaveTextContent('dev/a');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(store.value).toMatchObject({ coils: [{ address: 5 }, { address: 10 }] });
  });

  test('toggles a channel from the row without opening the drawer', () => {
    const { store } = renderForm({ coils: [makeBit('dev/a')] });

    fireEvent.click(screen.getByLabelText('Enabled dev/a'));

    expect(store.value).toMatchObject({ coils: [{ enabled: false }] });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('edits a channel in the drawer and shows the result in the row', () => {
    const { store } = renderForm({ coils: [makeBit('dev/a')], holdings: [makeWord('dev/z'), makeWord('dev/b')] });

    const drawer = openDrawer('dev/b');
    expect(within(drawer).getByRole('heading')).toHaveTextContent('dev/b');
    expect(drawer).toHaveTextContent('mbgate.labels.types.holdings');
    fireEvent.change(within(drawer).getByLabelText('Address'), { target: { value: '77' } });
    fireEvent.click(within(drawer).getByLabelText('Word swap'));
    fireEvent.click(within(drawer).getByRole('button', { name: 'mbgate.buttons.done' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getRow('b')).toHaveTextContent('1 : 77');
    expect(store.value).toMatchObject({
      coils: [{ topic: 'dev/a', address: 10 }],
      holdings: [{ topic: 'dev/z', address: 10 }, { topic: 'dev/b', address: 77, wordswap: true }],
    });
  });

  test('opens the drawer by clicking the row', () => {
    renderForm({ coils: [makeBit('dev/a')] });

    fireEvent.click(screen.getByText('1 : 10'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('on mobile shows the register type under the address and hides the data', () => {
    media.isMobile = true;
    renderForm({ holdings: [makeWord('dev/a')] });

    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
    expect(screen.getByText('mbgate.labels.types.holdings').closest('td')).toHaveTextContent('1 : 10');
    expect(screen.queryByText(/mbgate\.labels\.data/)).not.toBeInTheDocument();
  });

  test('marks a channel with invalid fields', () => {
    renderForm({ holdings: [makeWord('dev/a'), makeWord('dev/b', { size: -5 })] });

    expect(screen.getAllByRole('img', { name: 'mbgate.errors.invalid-values' })).toHaveLength(1);
    expect(within(getRow('b')).getByRole('img', { name: 'mbgate.errors.invalid-values' })).toBeInTheDocument();
  });

  test('keeps the drawer open when the removal is cancelled with Escape', () => {
    const { store } = renderForm({ coils: [makeBit('dev/a')] });

    fireEvent.click(within(openDrawer('dev/a')).getByRole('button', { name: 'forms.remove' }));
    fireEvent.keyDown(screen.getByText('forms.confirm-remove'), { key: 'Escape' });

    expect(screen.queryByText('forms.confirm-remove')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('dev/a');
    expect(store.value).toMatchObject({ coils: [{ topic: 'dev/a' }] });
  });

  test('gives every column a name', () => {
    renderForm({ coils: [makeBit('dev/a')] });

    screen.getAllByRole('columnheader').forEach((header) => expect(header).toHaveAccessibleName());
  });

  test('removes a channel only after confirmation', async () => {
    const { store } = renderForm({ coils: [makeBit('dev/a')], holdings: [makeWord('dev/z'), makeWord('dev/b')] });

    fireEvent.click(within(openDrawer('dev/b')).getByRole('button', { name: 'forms.remove' }));
    expect(store.value).toMatchObject({ holdings: [{ topic: 'dev/z' }, { topic: 'dev/b' }] });
    const confirmation = screen.getByText('forms.confirm-remove').closest<HTMLElement>('[role="dialog"]');
    await act(async () => {
      fireEvent.click(within(confirmation).getByRole('button', { name: 'forms.remove' }));
    });

    expect(store.value).toMatchObject({ coils: [{ topic: 'dev/a' }], holdings: [{ topic: 'dev/z' }] });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
