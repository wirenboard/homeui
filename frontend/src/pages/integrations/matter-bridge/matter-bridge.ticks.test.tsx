// @vitest-environment happy-dom
import type { ComponentProps } from 'react';
import { NOW, makePairing, makeStatus } from '@/stores/matter-bridge/fixtures';
import { screen } from '@/test/render';
import type * as Devices from './components/devices';
import { makeParts, makePart } from './fixtures';
import { closeMatterBridgePage, renderMatterBridgePage, resetMatterBridgePage } from './page-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const drawn = vi.hoisted(() => ({ devices: 0 }));

// The card of devices as it is, counted each time it is drawn.
vi.mock('./components/devices', async (importOriginal) => {
  const { DevicesCard } = await importOriginal<typeof Devices>();
  return {
    DevicesCard: (props: ComponentProps<typeof DevicesCard>) => {
      drawn.devices += 1;
      return <DevicesCard {...props} />;
    },
  };
});

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

describe('MatterBridgePage', () => {
  it('moves the countdown of an open window each second without drawing the devices again', async () => {
    vi.setSystemTime(NOW);
    await renderMatterBridgePage(makeStatus({
      pairing: makePairing({ closes_at: NOW + 15 * 60_000 }), parts: makeParts([makePart(1), makePart(2)]),
    }));
    await screen.findByText('matter-bridge.labels.window-left(left=15:00)');
    const before = drawn.devices;

    vi.setSystemTime(NOW + 2000);

    expect(await screen.findByText('matter-bridge.labels.window-left(left=14:58)', {}, { timeout: 2500 }))
      .toBeInTheDocument();
    expect(drawn.devices).toBe(before);
  });
});
