import { expect, type Mock, vi } from 'vitest';
import { authStore } from '@/stores/auth';
import { configuratorStore } from '@/stores/device-configurator';
import { getMatterBridgeStatus, type MatterBridgeStatus, matterBridgeStore } from '@/stores/matter-bridge';
import { resetMatterBridgeStore } from '@/stores/matter-bridge/test-helpers';
import { uiStore } from '@/stores/ui';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  cleanup, fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import MatterBridgePage from './matter-bridge';

// For tests that mock the api, ui and auth stores and '@/layouts/page' with the mocks of src/test/mocks.

/** Where the page sent the person: a test of it mocks useNavigate of react-router-dom with this. */
export const navigateTo: Mock = vi.fn();

/** Draws the page and waits for the first answer; with no status, the bridge is as resetMatterBridgeApi left it. */
export const renderMatterBridgePage = async (status?: MatterBridgeStatus) => {
  if (status) {
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(status);
  }
  const view = render(<MatterBridgePage />);
  await waitFor(() => expect(matterBridgeStore.isLoading).toBe(false));
  return view;
};

/** Before each test: an admin, a menu with the bridge, a new store, a bridge that is well. */
export const resetMatterBridgePage = () => {
  vi.mocked(authStore.hasRights).mockReturnValue(true);
  Object.assign(uiStore, { modules: ['matter-bridge'], menuItems: [{ id: 'integrations' }] });
  resetMatterBridgeStore();
  resetMatterBridgeApi();
  configuratorStore.select(null);
  navigateTo.mockReset();
};

/** After each test. The page goes first, as in the browser: stopping the store drops the code. */
export const closeMatterBridgePage = () => {
  cleanup();
  matterBridgeStore.stopWatching();
  vi.useRealTimers();
};

/** The problems over the page in order; one of a single line has no `todo`, which toEqual reads as "not said". */
export const problems = () => screen.queryAllByTestId('page-error').map((problem) => ({
  variant: problem.dataset.variant,
  head: (problem.querySelector('.matterBridge-problemHead') ?? problem).textContent,
  todo: problem.querySelector('.matterBridge-problemTodo')?.textContent,
}));

/** A card of the page by the key of its heading; a Card is a group with its heading in it. */
export const cardOf = (heading: string) => screen.getByRole('heading', { level: 4, name: heading })
  .closest<HTMLElement>('[role="group"]');

/** What the open dialog says: its heading, then its paragraphs in order. */
export const dialogSays = () => {
  const dialog = screen.getByRole('dialog');
  return {
    heading: within(dialog).getByRole('heading').textContent,
    lines: [...dialog.querySelectorAll('p')].map((line) => line.textContent),
  };
};

/** Opens the dialog of a new code from the card of settings. */
export const askToChangeCode = () => fireEvent.click(
  within(cardOf('matter-bridge.labels.settings')).getByRole('button', { name: 'matter-bridge.buttons.new-code' }),
);
