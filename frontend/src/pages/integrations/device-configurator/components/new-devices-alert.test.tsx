// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import { NewDevicesAlert } from './new-devices-alert';

vi.mock('../utils', async (importOriginal) => ({
  ...await importOriginal() as Record<string, unknown>,
  listDevices: () => ['relay', 'sensor'],
  deviceControls: () => [{ id: 'x/K1', controlId: 'K1', name: 'K1' }],
  classifyCell: () => ({ cls: 'bin_rw' }),
  isVirtualDevice: () => false,
}));

describe('NewDevicesAlert', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reports the controller devices that are not set up', () => {
    render(<NewDevicesAlert />);

    expect(screen.getByText('configurator.labels.new-devices-count')).toBeTruthy();
  });

  it('disappears for good after it is closed', () => {
    const { unmount } = render(<NewDevicesAlert />);
    fireEvent.click(screen.getAllByRole('button').at(-1));
    unmount();

    render(<NewDevicesAlert />);

    expect(screen.queryByText('configurator.labels.new-devices-count')).toBeNull();
  });
});
