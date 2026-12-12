// @vitest-environment happy-dom
import { MINUTE, NOW, makePairing } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { buttonState } from '../../test-helpers';
import { PairingWindow } from './pairing-window';
import type { PairingWindowProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

beforeEach(() => {
  vi.mocked(copyToClipboard).mockClear();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const showWindow = (over: Partial<PairingWindowProps> = {}) => render(
  <PairingWindow
    pairing={null}
    hasNoFabrics={false}
    exposedCount={5}
    configuredCount={7}
    clockOffset={0}
    isAskingBridge={false}
    hasExpired={false}
    isBridgeOffline={false}
    onAdd={vi.fn()}
    onClose={vi.fn()}
    {...over}
  />,
);

const WAITING = {
  pairing: makePairing({
    manual_code: '23331712339', payload: 'MT:Y.K9042C00KA0648G00', qr_version: 'abcdef12',
    closes_at: NOW + 14 * MINUTE + 32_000,
  }),
};
const CODE_BUTTONS = ['2333-171-2339', 'matter-bridge.buttons.copy: matter-bridge.labels.manual-code'];

describe('PairingWindow', () => {
  describe('while closed', () => {
    const OPENING = { isAskingBridge: true, isOpening: true };
    const NEW_FABRIC = 'new-fabric';
    const EMPTY = 'fabrics-empty';

    it.each([
      { props: {}, title: NEW_FABRIC, note: 'closed-paired', add: 'enabled' },
      { props: { hasNoFabrics: true }, title: EMPTY, note: 'closed(count=5)', add: 'enabled' },
      { props: { ...OPENING, hasNoFabrics: true }, title: EMPTY, note: 'opening', add: 'disabled' },
      { props: { isAskingBridge: true }, title: NEW_FABRIC, note: 'closed-paired', add: 'disabled' },
      { props: { hasExpired: true }, title: NEW_FABRIC, note: 'expired', add: 'enabled' },
      { props: { isBridgeOffline: true, hasExpired: true }, title: NEW_FABRIC, note: 'offline', add: 'disabled' },
      { props: { ...OPENING, isBridgeOffline: true }, title: NEW_FABRIC, note: 'opening', add: 'disabled' },
    ])('shows the title $title, the hint $note and the add button $add', ({ props, title, note, add }) => {
      showWindow(props);

      expect(screen.getByText(`matter-bridge.labels.${title}`)).toBeInTheDocument();
      expect(screen.getByText(`matter-bridge.labels.window-${note}`)).toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.open-window')).toBe(add);
    });

    it.each([
      { when: 'nothing is switched on in the configurator', props: { configuredCount: 0 }, lines: ['no-devices'] },
      { when: 'none of the parts switched on is exposed', props: { configuredCount: 2 }, lines: ['none-exposed'] },
      { when: 'nothing switched on is readable', props: { configuredCount: 0, skippedCount: 2 }, lines: ['none-read'] },
      { when: 'the time ran out', props: { configuredCount: 0, hasExpired: true }, lines: [] },
      { when: 'the bridge is off the network', props: { configuredCount: 0, isBridgeOffline: true }, lines: [] },
      { when: 'the bridge exposes at least one part', props: { exposedCount: 1, configuredCount: 2 }, lines: [] },
    ])('shows why the first app would get nothing when $when', ({ props, lines }) => {
      showWindow({ hasNoFabrics: true, exposedCount: 0, ...props });

      expect(screen.queryAllByText(/^matter-bridge\.labels\.window-(no-devices|none-exposed|none-read)$/)
        .map((line) => line.textContent)).toEqual(lines.map((key) => `matter-bridge.labels.window-${key}`));
    });
  });

  describe('while an app has a window open over Matter', () => {
    // An app's window stands on a code of its own: ours would not be accepted, and the app set its time.
    const BY_APP = {
      pairing: { opened_by: 'app' as const, app: { index: 2 }, closes_at: null },
      openerName: 'Aqara',
    };

    it('names the app, says the code is in it and that it closes the window, with no code or picture of ours', () => {
      showWindow(BY_APP);

      expect(screen.getByText('matter-bridge.labels.window-app-code(app=Aqara)')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.window-app-time')).toBeInTheDocument();
      expect(screen.queryByText('2333-171-2339')).not.toBeInTheDocument();
      expect(screen.queryByAltText('matter-bridge.labels.qr-alt')).not.toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.close-window')).toBe('enabled');
    });

    it('says only that an app opened it when the bridge could not tell which', () => {
      showWindow({ ...BY_APP, openerName: null });

      expect(screen.getByText('matter-bridge.labels.window-app-code-unknown')).toBeInTheDocument();
    });

    it('shows our code for a basic window an app opened, which stands on the code of the bridge', () => {
      const basic = { ...WAITING.pairing, opened_by: 'app' as const, app: { index: 2 }, closes_at: null };
      showWindow({ pairing: basic, openerName: 'Aqara' });

      expect(screen.getByText('matter-bridge.labels.window-waiting')).toBeInTheDocument();
      expect(screen.getByText('2333-171-2339')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.window-app-time')).toBeInTheDocument();
    });
  });

  describe('while the bridge waits', () => {
    it('shows the wait, the grouped code, two steps and the picture instead of the add button', () => {
      showWindow(WAITING);

      expect(screen.getByText('matter-bridge.labels.new-fabric')).toBeInTheDocument();
      expect(screen.getByText('matter-bridge.labels.window-waiting')).toBeInTheDocument();
      expect(screen.getByText('2333-171-2339')).toBeInTheDocument();
      expect(screen.getAllByRole('listitem').map((step) => step.textContent))
        .toEqual(['matter-bridge.labels.step-add', 'matter-bridge.labels.step-scan']);
      // The payload is a credential and must not travel in a query string.
      expect(screen.getByAltText('matter-bridge.labels.qr-alt'))
        .toHaveAttribute('src', '/matter-bridge/pairing.svg?v=abcdef12');
      expect(buttonState('matter-bridge.buttons.open-window')).toBe('absent');
    });

    it.each(CODE_BUTTONS)('copies the code without dashes when %s is pressed and has a single copy button', (name) => {
      showWindow(WAITING);

      fireEvent.click(screen.getByRole('button', { name }));

      expect(copyToClipboard).toHaveBeenCalledExactlyOnceWith('23331712339');
      expect(screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.copy/ })).toHaveLength(1);
    });

    it('never puts the payload the picture encodes anywhere in the page', () => {
      showWindow(WAITING);

      // Not the text alone: a title, an alt or an address would carry it too.
      expect(document.body.innerHTML).not.toContain('MT:');
    });

    it('puts the wait, time left and cancel in the title row', () => {
      showWindow(WAITING);

      const row = screen.getByText('matter-bridge.labels.new-fabric').closest('div');
      expect(row).toContainElement(screen.getByText('matter-bridge.labels.window-waiting'));
      expect(row).toContainElement(screen.getByText('matter-bridge.labels.window-left(left=14:32)'));
      expect(row).toContainElement(screen.getByRole('button', { name: 'matter-bridge.buttons.close-window' }));
    });

    it('disables the cancel while a request to the bridge is pending', () => {
      showWindow({ ...WAITING, isAskingBridge: true });

      expect(buttonState('matter-bridge.buttons.close-window')).toBe('disabled');
    });

    it('renders flat, with no alert and no live region', () => {
      showWindow(WAITING);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(document.querySelector('[aria-live]')).not.toBeInTheDocument();
    });

    it('shows the refusal under the code when cancelling was refused', () => {
      showWindow({ ...WAITING, refusal: 'Could not cancel pairing: try again' });

      expect(screen.getByText('Could not cancel pairing: try again')).toBeInTheDocument();
    });

    it('shows no refusal while nothing was refused', () => {
      showWindow(WAITING);

      expect(screen.queryByText(/^Could not/)).not.toBeInTheDocument();
    });
  });
});
