// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import { PairingWindow } from './pairing-window';

const emptyBridge = (devicesCount: number, configuredCount: number) => (
  <PairingWindow
    pairing={null}
    devicesCount={devicesCount}
    configuredCount={configuredCount}
    left=""
    isChanging={false}
    hasFailed={false}
    hasExpired={false}
    isOffline={false}
    isEmpty={true}
    onOpen={vi.fn()}
    onClose={vi.fn()}
  />
);

/** Why the first app would get nothing (В107): nothing is picked, or nothing picked is given. */
describe('PairingWindow of a bridge with no fabric that gives nothing', () => {
  it('asks to pick devices in the configurator when the config gives the bridge no part', () => {
    render(emptyBridge(0, 0));

    expect(screen.getByText('matter.labels.window-no-devices')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-none-passed')).not.toBeInTheDocument();
  });

  it('says the picked parts are not given, and does not ask to pick them, when none of them is exposed', () => {
    // Every part is of a type held back (Р88): picked in the configurator, kept from Matter.
    render(emptyBridge(0, 2));

    expect(screen.getByText('matter.labels.window-none-passed')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-no-devices')).not.toBeInTheDocument();
  });

  it('says neither while the bridge gives at least one part', () => {
    render(emptyBridge(1, 2));

    expect(screen.getByText('matter.labels.window-closed')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-none-passed')).not.toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-no-devices')).not.toBeInTheDocument();
  });
});
