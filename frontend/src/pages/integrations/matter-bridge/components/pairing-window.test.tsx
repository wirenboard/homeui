// @vitest-environment happy-dom
import { makePairing } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { boxOf, buttonState } from '../test-helpers';
import type { PairingWindowProps } from '../types';
import { PairingWindow } from './pairing-window';

// The block under the list of fabrics: the button, the code that comes after it and the way to call it off.
// The words of the page show what they were given, so a test sees the number and the time left.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const showWindow = (over: Partial<PairingWindowProps> = {}) => render(
  <PairingWindow
    pairing={null}
    isEmpty={false}
    exposedCount={5}
    configuredCount={7}
    left=""
    isChanging={false}
    hasFailed={false}
    hasExpired={false}
    isOffline={false}
    onAdd={vi.fn()}
    onClose={vi.fn()}
    {...over}
  />,
);

// Used by several groups below: the block while the bridge waits to be added.
const WAITING = {
  pairing: makePairing({ manual_code: '23331712339', payload: 'MT:Y.K9042C00KA0648G00', qr_version: 'abcdef12' }),
  left: '14:32',
};

describe('PairingWindow, closed', () => {
  // A window on its way: the store says both that it asks the bridge and what for.
  const OPENING = { isChanging: true, isOpening: true };
  const PAIRED = 'matter-bridge.labels.new-fabric';
  const EMPTY = 'matter-bridge.labels.fabrics-empty';

  it.each([
    ['fabrics are paired', {}, PAIRED, 'matter-bridge.labels.window-closed-paired', 'enabled'],
    ['no fabric is paired yet', { isEmpty: true }, EMPTY, 'matter-bridge.labels.window-closed(count=5)', 'enabled'],
    ['a window is on its way', { ...OPENING, isEmpty: true }, EMPTY, 'matter-bridge.labels.window-opening', 'disabled'],
    ['the code is changed', { isChanging: true }, PAIRED, 'matter-bridge.labels.window-closed-paired', 'disabled'],
    ['the time ran out', { hasExpired: true }, PAIRED, 'matter-bridge.labels.window-expired', 'enabled'],
    [
      'offline, expired', { isOffline: true, hasExpired: true }, PAIRED, 'matter-bridge.labels.window-offline',
      'disabled',
    ],
    ['offline, opening', { ...OPENING, isOffline: true }, PAIRED, 'matter-bridge.labels.window-opening', 'disabled'],
  ] as const)('shows the title, the hint and the button state when %s', (_when, over, title, note, button) => {
    showWindow(over);

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(buttonState('matter-bridge.buttons.open-window')).toBe(button);
  });

  it.each([
    ['nothing is picked in the configurator', { configuredCount: 0 }, ['matter-bridge.labels.window-no-devices']],
    ['the picked parts are held back', { configuredCount: 2 }, ['matter-bridge.labels.window-none-passed']],
    [
      'nothing picked could be read', { configuredCount: 0, skippedCount: 2 },
      ['matter-bridge.labels.window-none-read'],
    ],
    ['the time ran out', { configuredCount: 0, hasExpired: true }, []],
    ['the bridge is off the network', { configuredCount: 0, isOffline: true }, []],
  ] as const)('says why the first app would get nothing when %s', (_when, over, lines) => {
    showWindow({ isEmpty: true, exposedCount: 0, ...over });

    expect(screen.queryAllByText(/^matter-bridge\.labels\.window-(no-devices|none-passed|none-read)$/)
      .map((line) => line.textContent)).toEqual(lines);
  });

  it('says nothing of that while the bridge gives at least one part', () => {
    showWindow({ isEmpty: true, exposedCount: 1, configuredCount: 2 });

    expect(screen.queryAllByText(/^matter-bridge\.labels\.window-(no-devices|none-passed|none-read)$/)).toEqual([]);
  });
});

describe('PairingWindow, while the bridge waits', () => {
  it('shows the grouped code, two steps and the picture, no add button', () => {
    showWindow(WAITING);

    expect(screen.getByText('2333-171-2339')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((step) => step.textContent))
      .toEqual(['matter-bridge.labels.step-add', 'matter-bridge.labels.step-scan']);
    // The payload is a credential and must not travel in a query string.
    expect(screen.getByAltText('matter-bridge.labels.qr-alt'))
      .toHaveAttribute('src', '/matter-bridge/pairing.svg?v=abcdef12');
    expect(buttonState('matter-bridge.buttons.open-window')).toBe('absent');
  });

  it('copies the code without its dashes when the code itself is clicked', () => {
    showWindow(WAITING);

    fireEvent.click(screen.getByText('2333-171-2339'));
    expect(copyToClipboard).toHaveBeenCalledWith('23331712339');
  });

  it('never puts the payload the picture encodes anywhere in the page', () => {
    showWindow(WAITING);

    // Not the text alone: a title, an alt or an address would carry it too.
    expect(document.body.innerHTML).not.toContain('MT:');
  });

  it('has one thing to copy while the bridge waits', () => {
    showWindow(WAITING);

    expect(screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.copy/ })).toHaveLength(1);
  });

  it('puts the wait, time left and cancel in the title row', () => {
    showWindow(WAITING);

    // Where the button that adds a fabric stood.
    const row = boxOf('matter-bridge.labels.new-fabric');
    expect(row).toContainElement(screen.getByText('matter-bridge.labels.window-waiting'));
    expect(row).toContainElement(screen.getByText('matter-bridge.labels.window-left(left=14:32)'));
    expect(row).toContainElement(screen.getByRole('button', { name: 'matter-bridge.buttons.close-window' }));
  });

  it('calls the wait off with the cancel', () => {
    const onClose = vi.fn();
    showWindow({ ...WAITING, onClose });

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.close-window' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('locks the cancel while a request to the bridge is pending', () => {
    showWindow({ ...WAITING, isChanging: true });

    expect(buttonState('matter-bridge.buttons.close-window')).toBe('disabled');
  });
});

describe('PairingWindow, in every face', () => {
  const FACES = [
    ['fabrics are paired', {}],
    ['no fabric is paired yet', { isEmpty: true }],
    ['the bridge waits', WAITING],
  ] as const;

  it.each(FACES)('puts the title and its action in one row when %s', (_face, over) => {
    showWindow(over);

    expect(boxOf(/^matter-bridge\.labels\.(new-fabric|fabrics-empty)$/))
      .toContainElement(screen.getByRole('button', { name: /window$/ }));
  });

  it.each(FACES)('stays flat when %s: no alert and no live region', (_face, over) => {
    showWindow(over);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.querySelector('[aria-live]')).not.toBeInTheDocument();
  });

  it.each([
    ['fabrics are paired', { hasFailed: true }, 1],
    ['no fabric is paired yet', { hasFailed: true, isEmpty: true }, 1],
    ['the bridge waits', { hasFailed: true, ...WAITING }, 1],
    ['the bridge waits and did not refuse', WAITING, 0],
  ] as const)('says the bridge refused when %s, and only after a refusal', (_face, over, said) => {
    showWindow(over);

    expect(screen.queryAllByText('matter-bridge.labels.window-failed')).toHaveLength(said);
  });
});
