// @vitest-environment happy-dom
import type { MatterFabric } from '@/stores/matter';
import { fireEvent, render, screen } from '@/test/render';
import { FabricsCard } from './fabrics-card';

const NOW = 1_800_000_000_000;

const FABRIC: MatterFabric = {
  index: 2,
  adminFabricLabel: '',
  vendor_id: 0x1349,
  vendor_name: 'Apple Home',
  label: { source: 'vendor', text: 'Apple Home' },
  online: true,
  subscriptions: 6,
  heard_at: NOW - 5000,
  controllers: [],
  link: { code: 'online', says: 'on the line' },
};

const openDetails = () => fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.fabric-details' }));

// Off the network the bridge has no session to ask an app over: a check would only say "not there".
describe('FabricsCard, the check of the link while the bridge is off the network', () => {
  it('offers no check and says why, in the details of the fabric', () => {
    render(<FabricsCard fabrics={[FABRIC]} now={NOW} isOffline onAction={vi.fn()} onCheck={vi.fn()} />);
    openDetails();

    expect(screen.queryByRole('button', { name: 'matter.buttons.check-link' })).not.toBeInTheDocument();
    expect(screen.queryByText('matter.labels.check-hint')).not.toBeInTheDocument();
    expect(screen.getByText('matter.labels.check-offline')).toBeInTheDocument();
  });

  it('offers the check again on the network, with its usual hint', () => {
    render(<FabricsCard fabrics={[FABRIC]} now={NOW} isOffline={false} onAction={vi.fn()} onCheck={vi.fn()} />);
    openDetails();

    expect(screen.getByRole('button', { name: 'matter.buttons.check-link' })).toBeEnabled();
    expect(screen.getByText('matter.labels.check-hint')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.check-offline')).not.toBeInTheDocument();
  });
});
