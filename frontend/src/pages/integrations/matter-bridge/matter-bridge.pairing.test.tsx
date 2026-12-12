// @vitest-environment happy-dom
import {
  type MatterBridgeStatus, changeMatterCode, getMatterBridgeStatus, matterBridgeStore, openMatterWindow,
} from '@/stores/matter-bridge';
import {
  MINUTE, NOW, held, makePairing, makeStatus, refusedWith,
} from '@/stores/matter-bridge/fixtures';
import {
  act, fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import { makeFabric, makeOverview } from './fixtures';
import MatterBridgePage from './matter-bridge';
import {
  askToChangeCode, cardOf, closeMatterBridgePage, dialogSays, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';
import { buttonState } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

const AQARA = makeFabric(1, 'Aqara');
const CLOSED = makeStatus({ fabrics: [AQARA] });
const WAITING = makeStatus({
  fabrics: [AQARA], pairing: makePairing({ manual_code: '23331712339', payload: 'MT:Y.K9042C00KA0648G00' }),
});

describe('MatterBridgePage', () => {
  describe('the pairing code', () => {
    const CODE = '2333-171-2339';

    it('shows the grouped code in the card of fabrics and never the payload', async () => {
      await renderMatterBridgePage(WAITING);

      expect(within(cardOf('matter-bridge.labels.fabrics')).getByText(CODE)).toBeInTheDocument();
      expect(document.body.innerHTML).not.toContain('MT:');
    });

    it('hides the code and its picture when the bridge stops answering', async () => {
      await renderMatterBridgePage(WAITING);
      vi.mocked(getMatterBridgeStatus).mockRejectedValue(new Error('502'));
      await act(() => matterBridgeStore.fetch());

      expect(document.body.innerHTML).not.toContain(CODE);
      expect(document.body.innerHTML).not.toContain('pairing.svg');
      expect(screen.getByText('Aqara')).toBeInTheDocument();
    });

    it('shows no code, nor anything else of the last visit, to whoever opens the page after it was left', async () => {
      const page = await renderMatterBridgePage(WAITING);
      page.unmount();
      expect(matterBridgeStore.status.pairing).toBeNull();

      vi.mocked(getMatterBridgeStatus).mockReturnValue(held<MatterBridgeStatus>().promise);
      render(<MatterBridgePage />);

      expect(screen.getByTestId('loading')).toBeInTheDocument();
      expect(screen.queryByText('Aqara')).not.toBeInTheDocument();
      expect(document.body.innerHTML).not.toContain(CODE);
    });
  });

  describe('the window', () => {
    it('shows a refused window under its button and not in the dialog of a new code', async () => {
      vi.mocked(openMatterWindow).mockRejectedValue(refusedWith('pairing_now'));
      await renderMatterBridgePage(CLOSED);
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.open-window' }));

      expect(await within(cardOf('matter-bridge.labels.fabrics'))
        .findByText('matter-bridge.labels.refused-pair: matter-bridge.labels.refusal-pairing_now')).toBeInTheDocument();
      askToChangeCode();
      expect(dialogSays().lines.filter((line) => line.includes('refus'))).toEqual([]);
    });

    it('counts the time left and the silence of a fabric by the clock of the controller', async () => {
      // The browser is five hours behind the controller; the window closes in fifteen minutes by the controller.
      vi.setSystemTime(NOW - 300 * MINUTE);
      const quiet = makeFabric(1, 'Aqara', {
        overview: makeOverview({ link: { status: 'off', kind: 'quiet', since: NOW - 5 * MINUTE } }),
      });
      await renderMatterBridgePage(makeStatus({ fabrics: [quiet], pairing: makePairing() }));

      expect(screen.getByText('matter-bridge.labels.window-left(left=15:00)')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.status-quiet(ago=5 minutes)')).toBeInTheDocument();
      vi.setSystemTime(NOW - 300 * MINUTE + 1000);
      expect(await screen.findByText('matter-bridge.labels.window-left(left=14:59)', {}, { timeout: 2000 }))
        .toBeInTheDocument();
    });
  });

  describe('the change of the code', () => {
    it('shows the cost of a new code and changes it only on confirm', async () => {
      await renderMatterBridgePage(CLOSED);
      askToChangeCode();

      expect(dialogSays()).toEqual({
        heading: 'matter-bridge.labels.new-code-heading',
        lines: ['matter-bridge.labels.new-code-why', 'matter-bridge.labels.new-code-cost'],
      });
      expect(changeMatterCode).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.new-code-confirm' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(changeMatterCode).toHaveBeenCalledTimes(1);
    });

    it('disables the new code and the reset while a window is asked', async () => {
      vi.mocked(openMatterWindow).mockReturnValue(held<void>().promise);
      await renderMatterBridgePage(CLOSED);
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.open-window' }));

      expect(buttonState('matter-bridge.buttons.new-code')).toBe('disabled');
      expect(buttonState('matter-bridge.buttons.reset')).toBe('disabled');
    });

    it('disables Add and the reset while a new code is asked', async () => {
      vi.mocked(changeMatterCode).mockReturnValue(held<void>().promise);
      await renderMatterBridgePage(CLOSED);
      askToChangeCode();
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.new-code-confirm' }));

      // The dialog of the code stays open while it waits, and hides the page behind it.
      expect(screen.getByRole('button', { name: 'matter-bridge.buttons.open-window', hidden: true })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'matter-bridge.buttons.reset', hidden: true })).toBeDisabled();
    });
  });
});
