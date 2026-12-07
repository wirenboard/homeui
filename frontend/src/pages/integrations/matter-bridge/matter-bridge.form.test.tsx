// @vitest-environment happy-dom
import { setMatterBridgeSettings } from '@/stores/matter-bridge';
import { makePairing, makeStatus } from '@/stores/matter-bridge/fixtures';
import {
  fireEvent, screen, waitFor, within,
} from '@/test/render';
import { makePart, makeParts } from './fixtures';
import {
  cardOf, closeMatterBridgePage, dialogSays, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';
import { useFloatingRoot } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

useFloatingRoot();
beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// Two devices, the first of two parts: the bridge counts devices, not parts.
const TWO_DEVICES = makeParts([makePart(10, 1), makePart(10, 2), makePart(11, 1)]);
const withForm = (partsApart: boolean, over = {}) => makeStatus({
  parts: TWO_DEVICES,
  settings: {
    name_in_model: true, export_new_devices: true, parts_apart: partsApart, detailed_journal: true,
  },
  ...over,
});
const theSwitch = () => within(cardOf('matter-bridge.labels.settings'))
  .getByRole('checkbox', { name: 'matter-bridge.labels.parts-apart' });
const pressIn = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

describe('MatterBridgePage', () => {
  describe('the form of the devices', () => {
    it.each([
      { from: true, heading: 'form-heading-compound' },
      { from: false, heading: 'form-heading-apart' },
    ])('asks before every device changes its form from parts apart = $from, and switches only on confirm', async ({
      from, heading,
    }) => {
      await renderMatterBridgePage(withForm(from));

      fireEvent.click(theSwitch());

      expect(dialogSays()).toEqual({
        heading: `matter-bridge.labels.${heading}`,
        lines: ['matter-bridge.labels.form-count(count=2)', 'matter-bridge.labels.form-cost'],
      });
      expect(setMatterBridgeSettings).not.toHaveBeenCalled();

      pressIn('matter-bridge.buttons.form-confirm');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(setMatterBridgeSettings).toHaveBeenCalledExactlyOnceWith({ parts_apart: !from });
    });

    it('keeps the form when the dialog is cancelled', async () => {
      await renderMatterBridgePage(withForm(true));
      fireEvent.click(theSwitch());

      pressIn('matter-bridge.buttons.form-cancel');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(setMatterBridgeSettings).not.toHaveBeenCalled();
      expect(theSwitch()).toBeChecked();
    });

    it('shows the refusal of the bridge in the dialog, keeps it open, and not once it is opened again', async () => {
      vi.mocked(setMatterBridgeSettings).mockRejectedValue(new Error('409'));
      await renderMatterBridgePage(withForm(true));
      fireEvent.click(theSwitch());

      pressIn('matter-bridge.buttons.form-confirm');

      const dialog = screen.getByRole('dialog');
      expect(await within(dialog).findByText('matter-bridge.labels.form-failed')).toBeInTheDocument();

      pressIn('matter-bridge.buttons.form-cancel');
      fireEvent.click(theSwitch());
      expect(within(screen.getByRole('dialog')).queryByText('matter-bridge.labels.form-failed'))
        .not.toBeInTheDocument();
    });

    it.each([
      { when: 'the bridge waits to be paired', over: { pairing: makePairing() }, lock: 'pairing' },
      {
        when: 'the bridge is off the network',
        over: { network_error: { code: 'no_ipv6', reason: 'no IPv6' } },
        lock: 'offline',
      },
    ])('disables the switch and says why while $when', async ({ over, lock }) => {
      await renderMatterBridgePage(withForm(true, over));

      expect(theSwitch()).toBeDisabled();
      expect(theSwitch()).toHaveAccessibleDescription(
        `matter-bridge.labels.parts-apart-hint matter-bridge.labels.parts-apart-${lock}`,
      );
    });
  });
});
