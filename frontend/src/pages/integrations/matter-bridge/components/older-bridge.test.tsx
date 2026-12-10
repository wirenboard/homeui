// @vitest-environment happy-dom
import type { MatterBridgeFabric, MatterBridgePart } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { makeFabric, makeOverview, makePart } from '../fixtures';
import { PartDetails } from './devices/part-details';
import { FabricParts } from './fabrics/fabric-row';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

// What a bridge older than the page sent in these fields; the page has to stay up and say nothing wrong.
const OLD_PARTS_LINE = {
  status: 'ok', kind: 'all', count: 43, of: 43,
} as unknown as MatterBridgeFabric['overview']['parts'];
const OLD_FOLLOWED_BY = {
  status: 'ok', of: 1, answers: [{ index: 1, answer: 'yes' }],
} as unknown as MatterBridgePart['followed_by'];

describe('the page over a bridge older than it', () => {
  it('says nothing about parts in the status of a fabric', () => {
    const { container } = render(
      <FabricParts fabric={makeFabric(1, 'Yandex', { overview: makeOverview({ parts: OLD_PARTS_LINE }) })} now={NOW} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('opens the details of a part, with no advice about apps', () => {
    render(<PartDetails part={makePart(1, 1, { followed_by: OLD_FOLLOWED_BY })} fabrics={[makeFabric(1, 'Yandex')]} />);

    expect(screen.queryByText('matter-bridge.labels.app-no-advice')).not.toBeInTheDocument();
  });
});
