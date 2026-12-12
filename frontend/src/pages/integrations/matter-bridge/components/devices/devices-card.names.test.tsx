// @vitest-environment happy-dom
import type { MatterBridgeEndpoint, MatterBridgePart } from '@/stores/matter-bridge';
import {
  act, fireEvent, render, screen,
} from '@/test/render';
import { makePart, makeParts, tailOf } from '../../fixtures';
import { partRowOf, partRows, useFloatingRoot } from '../../test-helpers';
import { DevicesCard } from './devices-card';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { screenOf } = vi.hoisted(() => ({ screenOf: { isMobile: false, hasNoHover: false } }));
vi.mock('react-responsive', () => ({
  useMediaQuery: ({ query }: { query?: string }) => (
    query === '(hover: none)' ? screenOf.hasNoHover : screenOf.isMobile
  ),
}));

beforeEach(() => {
  screenOf.isMobile = false;
  screenOf.hasNoHover = false;
});
useFloatingRoot();

const LONG = 'Розетка у телевизора в гостиной';
const CUT = 'Розетка у телевиз';
const MARK = 'matter-bridge.labels.name-cut-mark';

const named = (part: MatterBridgePart, name: Partial<MatterBridgeEndpoint>): MatterBridgePart => (
  part.exposed ? { ...part, matter: { ...part.matter, ...name } } : part
);

const showCard = (list: MatterBridgePart[], structure = 'part_as_flat_device' as const) => render(
  <DevicesCard parts={makeParts(list)} structure={structure} />,
);

// The links of the list, not the one to the configurator under it.
const linkTexts = () => screen.getAllByRole('link')
  .filter((link) => link.closest('table, .matterBridge-deviceList'))
  .map((link) => link.textContent);

describe('DevicesCard: the names the apps get', () => {
  it('names a part as the apps get it, cut, with a mark that tells why and the name in full', () => {
    showCard([
      makePart(1, 1, { name: 'Board', as_device: true, device: { name: 'Board', last: false } }),
      named(makePart(1, 2, { name: LONG, device: { name: 'Board' } }), { name: CUT, name_cut: true }),
    ]);

    expect(partRows()[1].querySelector('.matterBridge-rowName').textContent).toBe(CUT);
    expect(screen.getAllByRole('button', { name: MARK })).toHaveLength(1);
    expect(linkTexts()).toEqual(['Board', CUT]);
  });

  it('opens the reason when the pointer rests on the mark', async () => {
    vi.useFakeTimers();
    showCard([named(makePart(1, 2, { name: LONG }), { name: CUT, name_cut: true })]);

    // The tooltip listens on what wraps the mark, and a pointer entering does not bubble.
    fireEvent.mouseEnter(screen.getByRole('button', { name: MARK }).parentElement);
    await act(() => vi.advanceTimersByTimeAsync(500));
    vi.useRealTimers();

    expect(screen.getByRole('tooltip')).toHaveTextContent(`matter-bridge.labels.name-cut(name=${LONG})`);
  });

  it('opens the reason by a tap on a screen with no hover', () => {
    screenOf.hasNoHover = true;
    showCard([named(makePart(1, 2, { name: LONG }), { name: CUT, name_cut: true })]);

    fireEvent.click(screen.getByRole('button', { name: MARK }));

    expect(screen.getByRole('tooltip')).toHaveTextContent(`matter-bridge.labels.name-cut(name=${LONG})`);
  });

  it('names a device as the apps get it only where its name is the name of its first part', () => {
    showCard([
      named(makePart(1, 1, { name: LONG, as_device: true, device: { name: LONG } }), { name: CUT, name_cut: true }),
      named(makePart(2, 1, { name: 'Probe', device: { name: LONG } }), { name: 'Probe' }),
    ]);

    expect(linkTexts()).toEqual([CUT, LONG, 'Probe']);
    expect(partRowOf(screen.getByRole('link', { name: CUT })).querySelectorAll('.matterBridge-nameCut'))
      .toHaveLength(1);
    expect(screen.getByRole('link', { name: CUT }))
      .toHaveAttribute('title', `matter-bridge.labels.open-device(name=${LONG})`);
  });

  it('names a device exposed whole as the apps get it, and its parts in full', () => {
    const whole = { name: CUT, name_cut: true, name_of: 'device' } as const;
    showCard([
      named(makePart(1, 1, { name: 'Socket by the window', device: { name: LONG, last: false } }), whole),
      named(makePart(1, 2, { name: LONG, device: { name: LONG } }), whole),
    ], 'parts_as_composed_device' as 'part_as_flat_device');

    expect(linkTexts()).toEqual([CUT, 'Socket by the window', LONG]);
    expect(screen.getAllByRole('button', { name: MARK })).toHaveLength(1);
  });

  it('says a name the bridge made in the page\'s words, and puts no mark on it', () => {
    const unnamed = `matter-bridge.labels.device-unnamed(tail=${tailOf(3)})`;
    showCard([
      makePart(3, 1, {
        name: `Device ${tailOf(3)}`,
        as_device: true,
        device: { name: `Device ${tailOf(3)}`, derived: true, last: false },
      }),
      makePart(3, 2, {
        name: `Device ${tailOf(3)} 2`, derived: true, device: { name: `Device ${tailOf(3)}`, derived: true },
      }),
    ]);

    expect(linkTexts()).toEqual([unnamed, `${unnamed} 2`]);
    expect(screen.queryByRole('button', { name: MARK })).not.toBeInTheDocument();
  });

  it('names the device on its band on a phone as the apps get it, with the mark beside the band name', () => {
    screenOf.isMobile = true;
    screenOf.hasNoHover = true;
    showCard([
      named(makePart(1, 1, { name: LONG, as_device: true, device: { name: LONG } }), { name: CUT, name_cut: true }),
    ]);

    const band = document.querySelector('.matterBridge-deviceBand');
    expect(band.querySelector('.matterBridge-deviceLink').textContent).toBe(CUT);
    expect(band.querySelectorAll('.matterBridge-nameCut')).toHaveLength(1);
  });
});
