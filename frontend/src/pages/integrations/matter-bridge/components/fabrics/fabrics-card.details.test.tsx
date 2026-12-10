// @vitest-environment happy-dom
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeFabric } from '../../fixtures';
import { factIn } from '../../test-helpers';
import { FabricsCard } from './fabrics-card';
import type { FabricsCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

beforeEach(() => {
  vi.mocked(copyToClipboard).mockClear();
});

const showCard = (fabrics: MatterBridgeFabric[], props: Partial<FabricsCardProps> = {}) => render(
  <FabricsCard fabrics={fabrics} now={NOW} onCheck={vi.fn()} {...props}>{null}</FabricsCard>,
);
const toggleOf = (label: string) => screen.getByRole('button', {
  name: `matter-bridge.buttons.fabric-details(label=${label})`,
});

describe('FabricsCard', () => {
  describe('the details of a fabric', () => {
    const AQARA = makeFabric(2, 'Aqara', { vendor_name: 'Aqara Home', vendor_id: 0x115F });
    const HUE = makeFabric(3, 'Hue', { vendor_name: 'Philips', vendor_id: 0x100B });

    // Whether the chevron of each fabric says open, and the vendor in each details shown: whose they are.
    const opened = () => ({
      expanded: [toggleOf('Aqara'), toggleOf('Hue')].map((toggle) => toggle.getAttribute('aria-expanded')),
      vendors: screen.queryAllByRole('heading', { name: 'matter-bridge.labels.section-pairing' })
        .map((heading) => factIn(heading.closest('section'), 'matter-bridge.labels.fact-vendor')),
    });

    it('opens and closes the details of each fabric by its own chevron', () => {
      showCard([AQARA, HUE]);
      expect(opened()).toEqual({ expanded: ['false', 'false'], vendors: [] });

      fireEvent.click(toggleOf('Hue'));
      expect(opened()).toEqual({ expanded: ['false', 'true'], vendors: ['Philips (0x100B)'] });

      fireEvent.click(toggleOf('Aqara'));
      expect(opened()).toEqual({ expanded: ['true', 'true'], vendors: ['Aqara Home (0x115F)', 'Philips (0x100B)'] });

      fireEvent.click(toggleOf('Aqara'));
      expect(opened()).toEqual({ expanded: ['false', 'true'], vendors: ['Philips (0x100B)'] });
    });

    it('keeps the details open at their fabric when the rows change places', () => {
      const { rerender } = showCard([AQARA, HUE]);
      fireEvent.click(toggleOf('Aqara'));

      rerender(<FabricsCard fabrics={[HUE, AQARA]} now={NOW} onCheck={vi.fn()}>{null}</FabricsCard>);

      expect(opened()).toEqual({ expanded: ['true', 'false'], vendors: ['Aqara Home (0x115F)'] });
    });

    it('calls onCheck with the fabric whose check is pressed', () => {
      const onCheck = vi.fn();
      showCard([AQARA], { onCheck });

      fireEvent.click(toggleOf('Aqara'));
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.check-link' }));

      expect(onCheck).toHaveBeenCalledWith(AQARA);
    });

    it('shows a refused check in the details of its own fabric alone', () => {
      showCard([AQARA, HUE], { checkRefusal: { index: 3, text: 'Could not check the link: no such fabric' } });

      fireEvent.click(toggleOf('Aqara'));
      expect(screen.queryByText('Could not check the link: no such fabric')).not.toBeInTheDocument();

      fireEvent.click(toggleOf('Hue'));
      expect(screen.getAllByText('Could not check the link: no such fabric')).toHaveLength(1);
    });

    it('copies the details as text with the advice, without the check hint', () => {
      showCard([{
        ...AQARA, advice: [{ code: 'quiet', text: { ru: 'Привяжите мост заново.', en: 'Pair the bridge anew.' } }],
      }]);

      fireEvent.click(toggleOf('Aqara'));
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

      expect(copyToClipboard).toHaveBeenCalledOnce();
      const [[text]] = vi.mocked(copyToClipboard).mock.calls;
      expect(text.split('\n').slice(0, 4)).toEqual([
        'Aqara', '', 'matter-bridge.labels.section-pairing', 'matter-bridge.labels.fact-vendor: Aqara Home (0x115F)',
      ]);
      // The advice is what a person sends to support along with the rest.
      expect(text.split('\n')).toEqual(expect.arrayContaining([
        'matter-bridge.labels.commands-none', 'Pair the bridge anew.',
      ]));
      expect(text).not.toContain('matter-bridge.labels.check-hint');
    });
  });
});
