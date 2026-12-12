// @vitest-environment happy-dom
import { setLocalFabricLabel } from '@/stores/matter-bridge/api';
import { refusedWith } from '@/stores/matter-bridge/fixtures';
import { resetMatterBridgeStore } from '@/stores/matter-bridge/test-helpers';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import { makeFabric } from '../../fixtures';
import { FabricLabelDialog } from './fabric-label-dialog';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(() => {
  resetMatterBridgeApi();
  resetMatterBridgeStore();
});

const field = () => screen.getByRole('textbox', { name: 'matter-bridge.labels.fabric-label-field' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));

describe('FabricLabelDialog', () => {
  it.each([
    // The label typed here before; else the label of the app; never a name made from the vendor.
    { over: { localFabricLabel: 'Hall' }, seed: 'Hall' },
    { over: {}, seed: 'Home' },
    { over: { adminFabricLabel: '', label: { source: 'vendor', text: 'Yandex' } }, seed: '' },
  ] as const)('starts the field with "$seed"', ({ over, seed }) => {
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home', over)} onClose={vi.fn()} />);

    expect(field()).toHaveValue(seed);
  });

  it('cuts the typed label at the 32 characters Matter allows', () => {
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={vi.fn()} />);

    fireEvent.change(field(), { target: { value: 'The phone on the shelf in the hall, left one' } });

    expect(field()).toHaveValue('The phone on the shelf in the ha');
  });

  it.each([
    { over: {}, typed: 'Hall' },
    // An empty label clears the one typed here.
    { over: { localFabricLabel: 'Hall' }, typed: '' },
  ])('sends "$typed" for its fabric and closes once accepted', async ({ over, typed }) => {
    const onClose = vi.fn();
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home', over)} onClose={onClose} />);
    fireEvent.change(field(), { target: { value: typed } });

    save();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(setLocalFabricLabel).toHaveBeenCalledWith(2, typed);
  });

  it('shows that the label was not saved and stays open', async () => {
    vi.mocked(setLocalFabricLabel).mockRejectedValueOnce(refusedWith('no_stable_id'));
    const onClose = vi.fn();
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={onClose} />);

    save();

    expect(await within(screen.getByRole('dialog'))
      .findByText('matter-bridge.labels.refused-label: matter-bridge.labels.refusal-no_stable_id')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
