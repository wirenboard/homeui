import { expect, vi } from 'vitest';
import { authStore } from '@/stores/auth';
import { getMatterBridgeStatus, type MatterBridgeStatus, matterBridgeStore } from '@/stores/matter-bridge';
import { resetMatterBridgeStore } from '@/stores/matter-bridge/test-helpers';
import { uiStore } from '@/stores/ui';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import {
  cleanup, fireEvent, render, screen, waitFor, within,
} from '@/test/render';
import MatterBridgePage from './matter-bridge';

// For tests that mock the api, ui and auth stores and '@/layouts/page' with the mocks of src/test/mocks.

/** With no status, the bridge is as resetMatterBridgeApi left it. */
export const renderMatterBridgePage = async (status?: MatterBridgeStatus) => {
  if (status) {
    vi.mocked(getMatterBridgeStatus).mockResolvedValue(status);
  }
  const view = render(<MatterBridgePage />);
  await waitFor(() => expect(matterBridgeStore.isLoading).toBe(false));
  return view;
};

export const resetMatterBridgePage = () => {
  vi.mocked(authStore.hasRights).mockReturnValue(true);
  Object.assign(uiStore, { modules: ['matter-bridge'], menuItems: [{ id: 'integrations' }] });
  resetMatterBridgeStore();
  resetMatterBridgeApi();
};

/** After each test. The page goes first, as in the browser: stopping the store drops the code. */
export const closeMatterBridgePage = () => {
  cleanup();
  matterBridgeStore.stopWatching();
  vi.useRealTimers();
};

/** `todo` is undefined for a one-line problem: toEqual treats it as absent. */
export const problems = () => screen.queryAllByTestId('page-error').map((problem) => ({
  variant: problem.dataset.variant,
  head: (problem.querySelector('.matterBridge-problemHead') ?? problem).textContent,
  todo: problem.querySelector('.matterBridge-problemTodo')?.textContent,
}));

/** A Card is a group with its heading in it. */
export const cardOf = (heading: string) => screen.getByRole('heading', { level: 4, name: heading })
  .closest<HTMLElement>('[role="group"]');

export const dialogSays = () => {
  const dialog = screen.getByRole('dialog');
  return {
    heading: within(dialog).getByRole('heading').textContent,
    lines: [...dialog.querySelectorAll('p')].map((line) => line.textContent),
  };
};

export const askToChangeCode = () => fireEvent.click(
  within(cardOf('matter-bridge.labels.about')).getByRole('button', { name: 'matter-bridge.buttons.new-code' }),
);
