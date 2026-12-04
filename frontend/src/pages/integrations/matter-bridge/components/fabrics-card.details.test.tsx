// @vitest-environment happy-dom
import type { MatterFabric } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeFabric } from '../fixtures';
import { buttonState, factIn, sectionOf } from '../test-helpers';
import type { FabricsCardProps } from '../types';
import { FabricsCard } from './fabrics-card';

// The details under a row of the card of fabrics: how they open, the check of the link and the copy.
// The words of the page show what they were given, so the name of a fabric in a label is seen.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const showCard = (fabrics: MatterFabric[], props: Partial<FabricsCardProps> = {}) => render(
  <FabricsCard fabrics={fabrics} now={NOW} onAction={vi.fn()} onCheck={vi.fn()} {...props}>{null}</FabricsCard>,
);
const toggleOf = (label: string) => screen.getByRole('button', {
  name: `matter-bridge.buttons.fabric-details(label=${label})`,
});

describe('FabricsCard, the details under a row', () => {
  const AQARA = makeFabric(2, 'Aqara', { vendor_name: 'Aqara Home', vendor_id: 0x115F });
  const HUE = makeFabric(3, 'Hue', { vendor_name: 'Philips', vendor_id: 0x100B });

  it('opens and closes the details by the chevron named after the fabric', () => {
    showCard([AQARA]);
    expect(toggleOf('Aqara')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('heading', { name: 'matter-bridge.labels.section-pairing' })).not.toBeInTheDocument();

    fireEvent.click(toggleOf('Aqara'));
    expect(toggleOf('Aqara')).toHaveAttribute('aria-expanded', 'true');
    expect(sectionOf('matter-bridge.labels.section-pairing')).toBeInTheDocument();

    fireEvent.click(toggleOf('Aqara'));
    expect(screen.queryByRole('heading', { name: 'matter-bridge.labels.section-pairing' })).not.toBeInTheDocument();
  });

  it('opens the details of one fabric and not of its neighbour', () => {
    showCard([AQARA, HUE]);

    fireEvent.click(toggleOf('Hue'));

    expect(factIn(sectionOf('matter-bridge.labels.section-pairing'), 'matter-bridge.labels.fact-vendor'))
      .toBe('Philips (0x100B)');
    expect(toggleOf('Aqara')).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the details of two fabrics open at once', () => {
    showCard([AQARA, HUE]);

    fireEvent.click(toggleOf('Aqara'));
    fireEvent.click(toggleOf('Hue'));

    expect(screen.getAllByRole('heading', { name: 'matter-bridge.labels.section-pairing' })).toHaveLength(2);
  });

  it('keeps the details open at their fabric when the rows change places', () => {
    const { rerender } = showCard([AQARA, HUE]);
    fireEvent.click(toggleOf('Aqara'));

    rerender(<FabricsCard fabrics={[HUE, AQARA]} now={NOW} onAction={vi.fn()} onCheck={vi.fn()}>{null}</FabricsCard>);

    expect(factIn(sectionOf('matter-bridge.labels.section-pairing'), 'matter-bridge.labels.fact-vendor'))
      .toBe('Aqara Home (0x115F)');
    expect(toggleOf('Hue')).toHaveAttribute('aria-expanded', 'false');
  });

  it('hands the check to the page with the fabric asked for', () => {
    const onCheck = vi.fn();
    showCard([AQARA], { onCheck });

    fireEvent.click(toggleOf('Aqara'));
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.check-link' }));

    expect(onCheck).toHaveBeenCalledWith(AQARA);
  });

  it('says a failed check in the details of its fabric alone', () => {
    showCard([AQARA, HUE], { failedCheckIndex: 3 });

    fireEvent.click(toggleOf('Aqara'));
    expect(screen.queryByText('matter-bridge.labels.check-failed')).not.toBeInTheDocument();

    fireEvent.click(toggleOf('Hue'));
    expect(screen.getAllByText('matter-bridge.labels.check-failed')).toHaveLength(1);
  });

  it('copies fabric details as text, without the check button and its hint', () => {
    showCard([AQARA]);

    fireEvent.click(toggleOf('Aqara'));
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    const [[text]] = vi.mocked(copyToClipboard).mock.calls;
    expect(text.split('\n').slice(0, 4)).toEqual([
      'Aqara', '', 'matter-bridge.labels.section-pairing', 'matter-bridge.labels.fact-vendor: Aqara Home (0x115F)',
    ]);
    expect(text).not.toContain('matter-bridge.labels.check-hint');
    expect(text).not.toContain('matter-bridge.buttons.check-link');
  });

  it('offers no check while the bridge is offline, and says why', () => {
    showCard([AQARA], { isOffline: true });

    fireEvent.click(toggleOf('Aqara'));

    expect(buttonState('matter-bridge.buttons.check-link')).toBe('absent');
    expect(screen.getByText('matter-bridge.labels.check-offline')).toBeInTheDocument();
    expect(screen.queryByText('matter-bridge.labels.check-hint')).not.toBeInTheDocument();
  });
});
