// @vitest-environment happy-dom
import { render, screen } from '@/test/render';
import {
  didOf, keyOf, shortIdOf, tailOf,
} from '../fixtures';
import { DevicesCard } from './devices-card';

const devices = (list: unknown[]) => ({
  configured: list.length, exposed: list.length, skipped: 0, config_error: 'no device config at /x', list,
});

const SOCKET = {
  key: keyOf(10, 1),
  did: didOf(10),
  tag: shortIdOf(10, 1),
  pid: 1,
  name: 'Kitchen socket',
  type: 'outlet',
  zone: null,
  roles: ['on_off'],
  exposed: true,
  reason_code: null,
  reason: null,
  reason_status: null,
  channels: [],
  matter: null,
  followed_by: null,
  card: {
    did: didOf(10), tag: tailOf(10), name: 'wb-mr6c_21', unnamed: false, zone: null, parts: 1, first: true, last: true,
  },
};

/**
 * A config the bridge could not read - not there, or broken - leaves the list empty or as
 * it was. Empty, it is not "the configurator has no devices": nobody knows what it has.
 */
describe('DevicesCard, while the config is not read', () => {
  it('says the list is not read, not that the configurator is empty', () => {
    render(<DevicesCard parts={devices([]) as any} isUnread onOpenInConfigurator={() => {}} />);

    expect(screen.getByText('matter.labels.devices-unread')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.devices-empty')).toBeNull();
    // The way to the configurator stays under it.
    expect(screen.getByRole('link', { name: 'matter.labels.devices-link' })).toBeInTheDocument();
  });

  it('says the picked devices could not be read when the bridge skipped every one of them', () => {
    render(
      <DevicesCard parts={{ ...devices([]), skipped: 2, config_error: null } as any} onOpenInConfigurator={() => {}} />,
    );

    expect(screen.getByText('matter.labels.devices-none-read')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.devices-empty')).toBeNull();
    expect(screen.getByText(/matter\.labels\.devices-skipped/)).toBeInTheDocument();
  });

  it('draws the devices it still has as ever: a broken file leaves the last good ones', () => {
    render(<DevicesCard parts={devices([SOCKET]) as any} isUnread onOpenInConfigurator={() => {}} />);

    expect(screen.getByText('Kitchen socket')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.devices-unread')).toBeNull();
  });
});
