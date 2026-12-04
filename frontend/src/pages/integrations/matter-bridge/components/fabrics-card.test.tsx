// @vitest-environment happy-dom
import type { MatterFabric } from '@/stores/matter-bridge';
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen, within } from '@/test/render';
import { makeFabric, makeOverview, YANDEX } from '../fixtures';
import { buttonState, dataRows, useFloatingRoot } from '../test-helpers';
import { FabricMenuAction, type FabricsCardProps } from '../types';
import { FabricsCard } from './fabrics-card';

// The card of fabrics: its table, the menu of a row and its list on a phone; the details: fabrics-card.details.
// The words of the page show what they were given, so the name of a fabric in a label is seen.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

useFloatingRoot();

// Used by several groups below: a fabric whose app is on the line, follows both parts and sent no command.
const WELL = makeOverview({
  link: { status: 'ok', word: 'online' },
  parts: { status: 'ok', kind: 'all', followed: 2, of: 2 },
  commands: { status: 'off', last_at: null },
});
const showCard = (fabrics: MatterFabric[], props: Partial<FabricsCardProps> = {}) => render(
  <FabricsCard fabrics={fabrics} now={NOW} onAction={vi.fn()} onCheck={vi.fn()} {...props}>{null}</FabricsCard>,
);
const menuOf = (label: string) => screen.getByRole('button', {
  name: `matter-bridge.buttons.fabric-actions(label=${label})`,
});

describe('FabricsCard', () => {
  it('draws no empty table while nothing is paired', () => {
    showCard([]);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('puts the given block to add a fabric under the list', () => {
    render(
      <FabricsCard fabrics={[makeFabric(2, 'Aqara')]} now={NOW} onAction={vi.fn()} onCheck={vi.fn()}>
        <button type="button">Add a fabric</button>
      </FabricsCard>,
    );

    expect(screen.getByRole('table').compareDocumentPosition(screen.getByRole('button', { name: 'Add a fabric' })))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe('FabricsCard, the table of fabrics', () => {
  // Local time, so the day and the minute are the same in any time zone.
  const PAIRED_AT = new Date(2027, 0, 15, 14, 5).getTime();
  const DATES_SINCE = new Date(2026, 10, 1).getTime();

  it.each([
    // A date as the language writes it: here the English, dd/MM/yyyy.
    ['by its date and minute', { paired_kind: 'dated', paired_at: PAIRED_AT }, '15/01/2027, 14:05'],
    [
      'as before dates were kept', { paired_kind: 'before' },
      'matter-bridge.labels.paired-before(date=1 November 2026)',
    ],
    ['as not known, with neither', { paired_kind: 'unknown' }, 'matter-bridge.labels.unknown'],
  ] as const)('says when a fabric was paired: %s', (_what, over, said) => {
    showCard([makeFabric(2, 'Aqara', over)], { fabricsSince: DATES_SINCE });

    expect(within(dataRows()[0]).getByText(said)).toBeInTheDocument();
  });

  it('draws a fabric row in four columns, three status lines among them', () => {
    showCard([makeFabric(3, '', {
      vendor_id: YANDEX,
      vendor_name: null,
      label: { source: 'none', text: null },
      paired_kind: 'unknown',
      overview: WELL,
    })]);

    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'matter-bridge.labels.column-fabric', 'matter-bridge.labels.column-paired', 'matter-bridge.labels.column-status',
      'matter-bridge.labels.column-actions',
    ]);
    const row = within(dataRows()[0]);
    expect(row.getByText('matter-bridge.labels.fabric-unlabelled(index=3)')).toBeInTheDocument();
    expect(row.getByText('0x132F')).toBeInTheDocument();
    expect(row.getByText('matter-bridge.labels.status-online(ago=)')).toBeInTheDocument();
    expect(row.getByText('matter-bridge.labels.follows-all(count=2|of=2)')).toBeInTheDocument();
    expect(row.getByText('matter-bridge.labels.commands-never')).toBeInTheDocument();
  });
});

describe('FabricsCard, the menu of a row', () => {
  it('keeps unpairing behind a menu of two actions, nothing above them', () => {
    showCard([makeFabric(2, 'Aqara')]);
    expect(buttonState('matter-bridge.buttons.unpair')).toBe('absent');

    fireEvent.click(menuOf('Aqara'));

    expect(within(screen.getByRole('dialog')).getAllByRole('button').map((item) => item.textContent)).toEqual([
      'matter-bridge.buttons.set-label', 'matter-bridge.buttons.unpair',
    ]);
    expect(screen.getByRole('dialog'))
      .toHaveTextContent(/^matter-bridge\.buttons\.set-labelmatter-bridge\.buttons\.unpair$/);
  });

  it('reports which fabric and which action were chosen, and closes the menu', () => {
    const onAction = vi.fn();
    const hall = makeFabric(9, 'Hall');
    showCard([hall], { onAction });
    fireEvent.click(menuOf('Hall'));

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.unpair' }));

    expect(onAction).toHaveBeenCalledWith(hall, FabricMenuAction.Unpair);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('draws the menu in its popup outside the table', () => {
    // Inside a cell `.wb-tableCell * { z-index: 1 }` drew the menu under the rows below it.
    showCard([makeFabric(2, 'Aqara')]);

    fireEvent.click(menuOf('Aqara'));

    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'matter-bridge.buttons.set-label' }))
      .toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByRole('button', { name: 'matter-bridge.buttons.set-label' }))
      .not.toBeInTheDocument();
  });

  it('closes the menu on Escape', () => {
    // Holds the wiring of onOpenChange to the state of the menu.
    showCard([makeFabric(2, 'Aqara')]);
    fireEvent.click(menuOf('Aqara'));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the menu on a press elsewhere on the card', () => {
    showCard([makeFabric(2, 'Aqara')]);
    fireEvent.click(menuOf('Aqara'));

    // A pointer press on something real: the menu decides by the target of pointerdown.
    fireEvent.pointerDown(screen.getByText('matter-bridge.labels.column-paired'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('never leaves two menus open at once', () => {
    showCard([makeFabric(2, 'Aqara'), makeFabric(3, 'Hue')]);
    fireEvent.click(menuOf('Aqara'));

    // Pressing the second button is a press outside the first menu.
    fireEvent.pointerDown(menuOf('Hue'));
    fireEvent.click(menuOf('Hue'));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});

describe('FabricsCard on a phone', () => {
  beforeEach(() => {
    mobile.is = true;
  });
  afterEach(() => {
    mobile.is = false;
  });

  it('lists fabrics as stacked lines, with the date named inline', () => {
    showCard([makeFabric(1, 'Yandex', { paired_kind: 'unknown', overview: WELL })]);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Yandex')).toBeInTheDocument();
    expect(screen.getByText('matter-bridge.labels.status-online(ago=)')).toBeInTheDocument();
    expect(screen.getByText('matter-bridge.labels.column-paired: matter-bridge.labels.unknown')).toBeInTheDocument();
  });

  it('keeps the menu and the details of a fabric reachable', () => {
    showCard([makeFabric(1, 'Yandex')]);

    expect(buttonState('matter-bridge.buttons.fabric-actions(label=Yandex)')).toBe('enabled');
    expect(buttonState('matter-bridge.buttons.fabric-details(label=Yandex)')).toBe('enabled');
  });

  it('draws no empty list while nothing is paired', () => {
    showCard([]);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
