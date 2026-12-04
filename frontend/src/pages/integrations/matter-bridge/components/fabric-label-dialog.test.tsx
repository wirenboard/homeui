// @vitest-environment happy-dom
import { setLocalFabricLabel } from '@/stores/matter-bridge/api';
import { resetMatterBridgeStore } from '@/stores/matter-bridge/test-helpers';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import { makeFabric } from '../fixtures';
import { FabricLabelDialog } from './fabric-label-dialog';

// The dialog of a label typed on this controller for a fabric: what it starts with, what it sends, what it says.
vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(() => {
  resetMatterBridgeApi();
  resetMatterBridgeStore();
});

// Used by several groups below.
const field = () => screen.getByRole('textbox', { name: 'matter-bridge.labels.fabric-label-field' });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'common.buttons.save' }));

describe('FabricLabelDialog, what it starts with', () => {
  it.each([
    ['the label typed here before', { localFabricLabel: 'Hall' }, 'Hall'],
    ['the label of the app with none typed here', {}, 'Home'],
    ['nothing for one named by its vendor', { adminFabricLabel: '', label: { source: 'vendor', text: 'Yandex' } }, ''],
  ] as const)('starts with %s', (_what, over, seed) => {
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home', over)} onClose={vi.fn()} />);

    expect(field()).toHaveValue(seed);
  });

  it('says the label stays here and empty restores the app name', () => {
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={vi.fn()} />);
    const dialog = within(screen.getByRole('dialog'));

    expect(dialog.getByRole('heading', { name: 'matter-bridge.labels.fabric-label-heading' })).toBeInTheDocument();
    expect(dialog.getByText('matter-bridge.labels.fabric-label-local')).toBeInTheDocument();
    expect(dialog.getByText('matter-bridge.labels.fabric-label-empty')).toBeInTheDocument();
  });
});

describe('FabricLabelDialog, what it sends', () => {
  it('cuts the typed label at the 32 characters Matter allows', () => {
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={vi.fn()} />);

    fireEvent.change(field(), { target: { value: 'The phone on the shelf in the hall, left one' } });

    expect(field()).toHaveValue('The phone on the shelf in the ha');
  });

  it('sends the typed label for its fabric and closes once accepted', async () => {
    const onClose = vi.fn();
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={onClose} />);
    fireEvent.change(field(), { target: { value: 'Hall' } });

    save();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(setLocalFabricLabel).toHaveBeenCalledWith(2, 'Hall');
  });

  it('sends an empty label to clear the one typed here', async () => {
    const onClose = vi.fn();
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home', { localFabricLabel: 'Hall' })} onClose={onClose} />);
    fireEvent.change(field(), { target: { value: '' } });

    save();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(setLocalFabricLabel).toHaveBeenCalledWith(2, '');
  });

  it('says the label was not saved and stays open', async () => {
    vi.mocked(setLocalFabricLabel).mockRejectedValueOnce(new Error('409'));
    const onClose = vi.fn();
    render(<FabricLabelDialog fabric={makeFabric(2, 'Home')} onClose={onClose} />);

    save();

    expect(await within(screen.getByRole('dialog')).findByText('matter-bridge.labels.fabric-label-failed'))
      .toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
