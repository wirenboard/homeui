// @vitest-environment happy-dom
import { configuratorStore } from '@/stores/configurator';
import {
  type MatterBridgeAdvice, getMatterBridgeStatus, openMatterWindow, resetMatterBridge, setMatterBridgeExport,
  setMatterBridgeSettings, unpairFabric,
} from '@/stores/matter-bridge';
import { held, makeStatus } from '@/stores/matter-bridge/fixtures';
import {
  fireEvent, screen, waitFor, within,
} from '@/test/render';
import {
  didOf, makeFabric, makePart, makeParts,
} from './fixtures';
import {
  askToUnpair, cardOf, closeMatterBridgePage, dialogSays, navigateTo, renderMatterBridgePage, resetMatterBridgePage,
} from './page-helpers';
import { buttonState, useFloatingRoot } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));
vi.mock('@/stores/ui', () => import('@/test/mocks/matter-bridge-ui-store'));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/layouts/page', () => import('@/test/mocks/matter-bridge-page-layout'));
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...await importOriginal<object>(), useNavigate: () => navigateTo,
}));

// What a person does on the page and what the dialogs of the page say of it. The cards are the real ones, not
// stand-ins as in users.test.tsx: the page holds the link "store -> card".

useFloatingRoot();
beforeEach(resetMatterBridgePage);
afterEach(closeMatterBridgePage);

// Used by several groups below.
const AQARA = makeFabric(1, 'Aqara');
const PAIRED = makeStatus({ fabrics: [AQARA] });

describe('MatterBridgePage, unpairing a fabric', () => {
  const TWO = makeStatus({ fabrics: [AQARA, makeFabric(5, 'Yandex')] });

  it('says to unpair in the app first, then unpairs the chosen fabric', async () => {
    await renderMatterBridgePage(TWO);
    await askToUnpair(1);

    expect(dialogSays()).toEqual({
      heading: 'matter-bridge.labels.unpair-heading',
      lines: [
        'matter-bridge.labels.unpair-where(label=Yandex)',
        'matter-bridge.labels.unpair-why',
        'matter-bridge.labels.unpair-code',
        'matter-bridge.labels.unpair-here-note',
      ],
    });
    expect(unpairFabric).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.unpair-here' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(5);
  });

  it('says a refused unpairing in its dialog, not in the next one', async () => {
    vi.mocked(unpairFabric).mockRejectedValue(new Error('409'));
    await renderMatterBridgePage(TWO);
    await askToUnpair(0);
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.unpair-here' }));

    expect(await within(screen.getByRole('dialog')).findByText('matter-bridge.labels.unpair-failed'))
      .toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'common.buttons.close' }));
    await askToUnpair(1);
    expect(dialogSays().lines).not.toContain('matter-bridge.labels.unpair-failed');
  });

  it('lets an offline fabric go, warning the app will not hear', async () => {
    await renderMatterBridgePage(
      makeStatus({ fabrics: [AQARA], network_error: { code: 'no_ipv6', reason: 'no IPv6' } }),
    );
    await askToUnpair();

    expect(screen.getByText('matter-bridge.labels.unpair-offline')).toBeInTheDocument();
    expect(buttonState('matter-bridge.buttons.unpair-here')).toBe('enabled');
  });

  it('lets the fabric go on the network with no warning', async () => {
    await renderMatterBridgePage(PAIRED);
    await askToUnpair();

    expect(screen.queryByText('matter-bridge.labels.unpair-offline')).not.toBeInTheDocument();
    expect(buttonState('matter-bridge.buttons.unpair-here')).toBe('enabled');
  });
});

describe('MatterBridgePage, the reset of the bridge', () => {
  const askToReset = () => fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.reset' }));

  it.each([
    [
      'a bridge with a fabric', [AQARA],
      ['matter-bridge.labels.reset-fabrics(count=1)', 'matter-bridge.labels.reset-apps'],
    ],
    ['a bridge with none', [], ['matter-bridge.labels.reset-no-fabrics']],
  ])('says the reset cost to %s and resets only on confirm', async (_whom, fabrics, said) => {
    await renderMatterBridgePage(makeStatus({ fabrics }));
    askToReset();

    expect(dialogSays()).toEqual({
      heading: 'matter-bridge.labels.reset-heading',
      lines: [...said, 'matter-bridge.labels.reset-ids', 'matter-bridge.labels.reset-keeps'],
    });
    expect(resetMatterBridge).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.reset-confirm' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(resetMatterBridge).toHaveBeenCalledTimes(1);
  });

  it('says a refused reset in its dialog, which stays open', async () => {
    vi.mocked(resetMatterBridge).mockRejectedValue(new Error('409'));
    await renderMatterBridgePage(PAIRED);
    askToReset();
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.reset-confirm' }));

    expect(await within(screen.getByRole('dialog')).findByText('matter-bridge.labels.reset-failed'))
      .toBeInTheDocument();
  });
});

describe('MatterBridgePage, the switches of the bridge and of a device', () => {
  const nameInModel = () => screen.getByRole('checkbox', { name: 'matter-bridge.labels.name-in-model' });

  it('sends a setting and shows the switch as the bridge holds it', async () => {
    await renderMatterBridgePage(PAIRED);
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({
      settings: { name_in_model: false, parts_apart: true, detailed_journal: true },
    }));
    fireEvent.click(nameInModel());

    await waitFor(() => expect(nameInModel()).not.toBeChecked());
    expect(setMatterBridgeSettings).toHaveBeenCalledExactlyOnceWith({ name_in_model: false });
  });

  it('says a setting not saved in the card of settings', async () => {
    vi.mocked(setMatterBridgeSettings).mockRejectedValue(new Error('500'));
    await renderMatterBridgePage(PAIRED);
    fireEvent.click(nameInModel());

    expect(await within(cardOf('matter-bridge.labels.settings')).findByText('matter-bridge.labels.settings-failed'))
      .toBeInTheDocument();
    expect(nameInModel()).toBeChecked();
  });

  it('throws a device switch over a broken file, busy until answered', async () => {
    const request = held<void>();
    vi.mocked(setMatterBridgeExport).mockReturnValue(request.promise);
    await renderMatterBridgePage(makeStatus({
      parts: makeParts([makePart(10, 1, { device: { name: 'Hall socket' } })]),
      device_metadata_error: {
        code: 'device_metadata_unread', path: '/var/lib/x.json', reason: 'r', held: true, bad_path: null, bad_at: null,
      },
    }));
    const theSwitch = () => screen.getByRole('checkbox', {
      name: 'matter-bridge.labels.export-switch(name=Hall socket)',
    });
    fireEvent.click(theSwitch());

    expect(setMatterBridgeExport).toHaveBeenCalledExactlyOnceWith(didOf(10), false);
    expect(theSwitch()).toBeDisabled();
    request.answer();
    await waitFor(() => expect(theSwitch()).toBeEnabled());
  });
});

it('opens the card of a device in the configurator from its name', async () => {
  await renderMatterBridgePage(
    makeStatus({ parts: makeParts([makePart(10, 1, { device: { name: 'Hall socket' } })]) }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Hall socket' }));

  expect(configuratorStore.selection).toEqual({ id: `did:${didOf(10)}` });
  expect(navigateTo).toHaveBeenCalledExactlyOnceWith('/configurator');
});

describe('MatterBridgePage, an advice of the bridge to reconnect a fabric', () => {
  const RECONNECT: MatterBridgeAdvice = {
    code: 'reconnect_for_new_devices', line: 'parts', text: { ru: 'Переподключите', en: 'Reconnect it' },
    action: {
      kind: 'reconnect', label: { ru: 'Переподключить', en: 'Reconnect' }, confirm: { ru: 'Удалит', en: 'Removes it' },
    },
  };
  const ADVISED = makeStatus({ fabrics: [makeFabric(3, 'Yandex', { advice: [RECONNECT] })] });
  const askToReconnect = () => {
    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.advice' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
  };

  it('asks in the bridge words, then unpairs and opens a window', async () => {
    await renderMatterBridgePage(ADVISED);
    askToReconnect();

    expect(dialogSays()).toEqual({
      heading: 'Reconnect',
      lines: ['matter-bridge.labels.advice-fabric(label=Yandex)', 'Removes it'],
    });
    expect(unpairFabric).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reconnect' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(unpairFabric).toHaveBeenCalledExactlyOnceWith(3);
    expect(openMatterWindow).toHaveBeenCalledTimes(1);
  });

  it('says a refused unpairing in the dialog, which stays open', async () => {
    vi.mocked(unpairFabric).mockRejectedValue(new Error('409'));
    await renderMatterBridgePage(ADVISED);
    askToReconnect();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reconnect' }));

    expect(await within(screen.getByRole('dialog')).findByText('matter-bridge.labels.unpair-failed'))
      .toBeInTheDocument();
  });

  it('says a refused window under its button, and closes the dialog', async () => {
    vi.mocked(openMatterWindow).mockRejectedValue(new Error('409'));
    await renderMatterBridgePage(ADVISED);
    askToReconnect();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reconnect' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(within(cardOf('matter-bridge.labels.fabrics')).getByText('matter-bridge.labels.window-failed'))
      .toBeInTheDocument();
  });
});
