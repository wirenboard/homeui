// @vitest-environment happy-dom
import {
  type MatterStatus, type MatterWindow, changeMatterCode, closeMatterWindow, getMatterStatus, matterStore,
  openMatterWindow,
} from '@/stores/matter';
import {
  MINUTE, NOW, held, makePairing, makeStatus,
} from '@/stores/matter/fixtures';
import {
  act, fireEvent, screen, waitFor, within,
} from '@/test/render';
import {
  makeFabric, makeOverview, makePart, makeParts,
} from './fixtures';
import {
  cardOf, closeMatterPage, dialogSays, renderMatterPage, resetMatterPage,
} from './page-helpers';
import { buttonState } from './test-helpers';

vi.mock('@/stores/matter/api', () => import('@/test/mocks/matter-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-i18n'));

// Pairing on the page: the code and where it stands, what opens and closes it, and the change of the code.
// The cards are the real ones, not stand-ins as in users.test.tsx: the page holds the link "store -> card".

beforeEach(resetMatterPage);
afterEach(closeMatterPage);

// Used by several groups below.
const AQARA = makeFabric(1, 'Aqara');
const CLOSED = makeStatus({ fabrics: [AQARA] });
const WAITING = makeStatus({
  fabrics: [AQARA], pairing: makePairing({ manual_code: '23331712339', payload: 'MT:Y.K9042C00KA0648G00' }),
});

describe('MatterPage, the code is a credential', () => {
  // The code of WAITING as the page groups it.
  const CODE = '2333-171-2339';

  it('shows the grouped code in the fabrics card, never the payload', async () => {
    await renderMatterPage(WAITING);

    expect(within(cardOf('matter.labels.fabrics')).getByText(CODE)).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('MT:');
  });

  it('drops the code and its picture when the bridge stops answering', async () => {
    await renderMatterPage(WAITING);
    vi.mocked(getMatterStatus).mockRejectedValue(new Error('502'));
    await act(() => matterStore.fetch());

    expect(document.body.innerHTML).not.toContain(CODE);
    expect(document.body.innerHTML).not.toContain('pairing.svg');
    expect(screen.getByText('Aqara')).toBeInTheDocument();
  });

  it('shows no code to whoever opens the page after it was left', async () => {
    const page = await renderMatterPage(WAITING);
    page.unmount();

    // The bridge has not answered the new page yet: the last state is all it has.
    vi.mocked(getMatterStatus).mockReturnValue(held<MatterStatus>().promise);
    await renderMatterPage();

    expect(screen.getByText('Aqara')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(CODE);
  });
});

describe('MatterPage, the way to add a fabric in the card of fabrics', () => {
  const EMPTY = 'matter.labels.fabrics-empty';
  const NEW = 'matter.labels.new-fabric';

  it.each([
    ['nothing is paired', {}, EMPTY, NEW],
    ['a fabric is paired', { fabrics: [AQARA] }, NEW, EMPTY],
    ['the bridge waits for its first fabric', { pairing: makePairing() }, NEW, EMPTY],
  ])('titles it once when %s', async (_when, over, title, other) => {
    await renderMatterPage(makeStatus(over));
    const card = within(cardOf('matter.labels.fabrics'));

    expect(card.getAllByText(title)).toHaveLength(1);
    expect(card.queryByText(other)).not.toBeInTheDocument();
  });

  it.each([
    ['nothing is picked', {}, 'matter.labels.window-no-devices'],
    ['what is picked is held back', { configured: 3 }, 'matter.labels.window-none-passed'],
    ['nothing picked could be read', { skipped: 1 }, 'matter.labels.window-none-read'],
  ])('tells the first app it would get nothing when %s', async (_when, counts, line) => {
    await renderMatterPage(makeStatus({ parts: makeParts([], counts) }));

    expect(within(cardOf('matter.labels.fabrics')).getByText(line)).toBeInTheDocument();
  });

  it('says nothing of an empty first pairing while a part is given', async () => {
    await renderMatterPage(makeStatus({ parts: makeParts([makePart(1)]) }));

    expect(screen.queryByText(/^matter\.labels\.window-(no-devices|none-passed|none-read)$/)).not.toBeInTheDocument();
  });

  it.each([
    ['matter.buttons.open-window', CLOSED, openMatterWindow],
    ['matter.buttons.close-window', WAITING, closeMatterWindow],
  ])('sends %s to the bridge once, and changes no code', async (button, status, request) => {
    await renderMatterPage(status);
    fireEvent.click(screen.getByRole('button', { name: button }));

    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(changeMatterCode).not.toHaveBeenCalled();
  });

  it('says a refused window under its button, not in the code dialog', async () => {
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    await renderMatterPage(CLOSED);
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.open-window' }));

    expect(await within(cardOf('matter.labels.fabrics')).findByText('matter.labels.window-failed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.new-code' }));
    expect(dialogSays().lines).not.toContain('matter.labels.new-code-failed');
  });

  it('counts time left and silence by the clock of the controller', async () => {
    // The browser is five hours behind the controller; the window closes in fifteen minutes by the controller.
    vi.setSystemTime(NOW - 300 * MINUTE);
    const quiet = makeFabric(1, 'Aqara', {
      overview: makeOverview({ link: { status: 'off', word: 'quiet', since: NOW - 5 * MINUTE } }),
    });
    await renderMatterPage(makeStatus({ fabrics: [quiet], pairing: makePairing() }));

    expect(screen.getByText('matter.labels.window-left(left=15:00)')).toBeInTheDocument();
    expect(screen.getByText('matter.labels.status-quiet(ago=5 minutes)')).toBeInTheDocument();
  });
});

describe('MatterPage, the change of the code', () => {
  const askToChangeCode = () => fireEvent.click(
    within(cardOf('matter.labels.settings')).getByRole('button', { name: 'matter.buttons.new-code' }),
  );

  it('asks in the settings card, says the cost, then changes the code', async () => {
    await renderMatterPage(CLOSED);
    askToChangeCode();

    expect(dialogSays()).toEqual({
      heading: 'matter.labels.new-code-heading',
      lines: ['matter.labels.new-code-why', 'matter.labels.new-code-cost'],
    });
    expect(changeMatterCode).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.new-code-confirm' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(changeMatterCode).toHaveBeenCalledTimes(1);
  });

  it('offers no change of the code while a fabric is being added', async () => {
    await renderMatterPage(WAITING);

    expect(within(cardOf('matter.labels.settings')).getByText('matter.labels.pairing-code-busy')).toBeInTheDocument();
    expect(buttonState('matter.buttons.new-code')).toBe('absent');
  });

  it('says a refused code in its dialog, and forgets it on closing', async () => {
    vi.mocked(changeMatterCode).mockRejectedValue(new Error('409'));
    await renderMatterPage(CLOSED);
    askToChangeCode();
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.new-code-confirm' }));

    expect(await within(screen.getByRole('dialog')).findByText('matter.labels.new-code-failed')).toBeInTheDocument();
    expect(screen.queryByText('matter.labels.window-failed')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.new-code-cancel' }));
    askToChangeCode();
    expect(dialogSays().lines).not.toContain('matter.labels.new-code-failed');
  });

  it('locks changing the code and the reset while a window is asked', async () => {
    const request = held<MatterWindow>();
    vi.mocked(openMatterWindow).mockReturnValue(request.promise);
    await renderMatterPage(CLOSED);
    fireEvent.click(screen.getByRole('button', { name: 'matter.buttons.open-window' }));

    expect(buttonState('matter.buttons.new-code')).toBe('disabled');
    expect(buttonState('matter.buttons.reset')).toBe('disabled');

    request.answer({ ok: true });
    await waitFor(() => expect(buttonState('matter.buttons.reset')).toBe('enabled'));
  });
});
