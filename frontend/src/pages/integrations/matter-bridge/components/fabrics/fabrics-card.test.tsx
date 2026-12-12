// @vitest-environment happy-dom
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen, within } from '@/test/render';
import { localTime, makeFabric, makeOverview } from '../../fixtures';
import { buttonState, useFloatingRoot } from '../../test-helpers';
import { FabricsCard } from './fabrics-card';
import type { FabricsCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

useFloatingRoot();

afterEach(() => {
  mobile.is = false;
});

const showCard = (fabrics: MatterBridgeFabric[], props: Partial<FabricsCardProps> = {}) => render(
  <FabricsCard fabrics={fabrics} now={NOW} onCheck={vi.fn()} {...props}>{null}</FabricsCard>,
);
const menuOf = (label: string) => screen.getByRole('button', {
  name: `matter-bridge.buttons.fabric-actions(label=${label})`,
});

describe('FabricsCard', () => {
  it.each([
    { isMobile: false, role: 'table' },
    { isMobile: true, role: 'list' },
  ] as const)('does not show an empty $role while nothing is paired', ({ isMobile, role }) => {
    mobile.is = isMobile;

    showCard([]);

    expect(screen.queryByRole(role)).not.toBeInTheDocument();
  });

  it.each([
    { isMobile: false, role: 'table' },
    { isMobile: true, role: 'list' },
  ] as const)('says what a fabric is over the $role of fabrics', ({ isMobile, role }) => {
    mobile.is = isMobile;

    showCard([makeFabric(2, 'Aqara')]);

    expect(screen.getByText('matter-bridge.labels.fabrics-about').compareDocumentPosition(screen.getAllByRole(role)[0]))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('says what a fabric is while nothing is paired too', () => {
    showCard([]);

    expect(screen.getByText('matter-bridge.labels.fabrics-about')).toBeInTheDocument();
  });

  it('renders the given block to add a fabric under the list', () => {
    render(
      <FabricsCard fabrics={[makeFabric(2, 'Aqara')]} now={NOW} onCheck={vi.fn()}>
        <button type="button">Add a fabric</button>
      </FabricsCard>,
    );

    expect(screen.getByRole('table').compareDocumentPosition(screen.getByRole('button', { name: 'Add a fabric' })))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  describe('the table', () => {
    const PAIRED_AT = localTime(2027, 0, 15, 14, 5);
    const DATES_SINCE = localTime(2026, 10, 1);

    it.each([
      // A date as the language writes it: here the English, dd/MM/yyyy.
      { over: { paired_kind: 'dated', paired_at: PAIRED_AT }, said: '15/01/2027, 14:05' },
      { over: { paired_kind: 'before' }, said: 'matter-bridge.labels.paired-before(date=1 November 2026)' },
      { over: { paired_kind: 'unknown' }, said: 'matter-bridge.labels.unknown' },
    ] as const)('shows when a fabric was paired for the kind $over.paired_kind', ({ over, said }) => {
      showCard([makeFabric(2, 'Aqara', over)], { fabricsSince: DATES_SINCE });

      expect(within(screen.getAllByRole('row')[1]).getByText(said)).toBeInTheDocument();
    });

    it('shows a row in four columns, with no line about the parts for a fabric that passes none by', () => {
      showCard([makeFabric(2, 'Aqara')]);

      expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'matter-bridge.labels.column-fabric', 'matter-bridge.labels.column-paired',
        'matter-bridge.labels.column-status', 'matter-bridge.labels.column-actions',
      ]);
      const row = within(screen.getAllByRole('row')[1]);
      expect(row.getByText('matter-bridge.labels.status-online(ago=)')).toHaveClass('tag');
      expect(row.queryByText(/parts-missing/)).not.toBeInTheDocument();
    });

    it('shows the parts a fabric passes by in its status cell, under the chip', () => {
      const overview = makeOverview({ parts: { status: 'error', missing: 7, of: 43 } });
      showCard([makeFabric(1, 'Yandex', { overview })]);

      const status = screen.getByText('matter-bridge.labels.status-online(ago=)').closest('td');
      expect(within(status).getByText('matter-bridge.labels.parts-missing(count=7|of=43)')).toBeInTheDocument();
    });
  });

  describe('the menu of a row', () => {
    it('keeps unpair behind a menu of two actions, drawn outside the table', () => {
      showCard([makeFabric(2, 'Aqara')]);
      expect(buttonState('matter-bridge.buttons.unpair')).toBe('absent');

      fireEvent.click(menuOf('Aqara'));

      expect(within(screen.getByRole('dialog')).getAllByRole('button').map((item) => item.textContent)).toEqual([
        'matter-bridge.buttons.set-label', 'matter-bridge.buttons.unpair',
      ]);
      // Inside a cell `.wb-tableCell * { z-index: 1 }` drew the menu under the rows below it.
      expect(within(screen.getByRole('table')).queryByRole('button', { name: 'matter-bridge.buttons.set-label' }))
        .not.toBeInTheDocument();
    });

    it.each([
      { action: 'set-label', heading: 'matter-bridge.labels.fabric-label-heading' },
      { action: 'unpair', heading: 'matter-bridge.labels.unpair-heading' },
    ])('closes the menu and opens the dialog of $action for the fabric chosen', async ({ action, heading }) => {
      showCard([makeFabric(9, 'Hall')]);
      fireEvent.click(menuOf('Hall'));

      fireEvent.click(screen.getByRole('button', { name: `matter-bridge.buttons.${action}` }));

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByRole('heading').textContent).toBe(heading);
      expect(within(dialog).queryByRole('button', { name: 'matter-bridge.buttons.set-label' })).not.toBeInTheDocument();
    });

    it('closes the menu on Escape and on a press elsewhere on the card', () => {
      showCard([makeFabric(2, 'Aqara')]);
      fireEvent.click(menuOf('Aqara'));

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      fireEvent.click(menuOf('Aqara'));
      // A pointer press on something real: the menu decides by the target of pointerdown.
      fireEvent.pointerDown(screen.getByText('matter-bridge.labels.column-paired'));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('on a phone', () => {
    it('lists fabrics as stacked lines with the date named inline, the menu and details at hand', () => {
      mobile.is = true;

      showCard([makeFabric(1, 'Yandex', {
        paired_kind: 'unknown', overview: makeOverview({ parts: { status: 'error', missing: 7, of: 43 } }),
      })]);

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.getByText('Yandex')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.status-online(ago=)')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.column-paired: matter-bridge.labels.unknown')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.parts-missing(count=7|of=43)')).toBeInTheDocument();
      expect([
        buttonState('matter-bridge.buttons.fabric-actions(label=Yandex)'),
        buttonState('matter-bridge.buttons.fabric-details(label=Yandex)'),
      ]).toEqual(['enabled', 'enabled']);
    });
  });
});
