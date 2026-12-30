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

export const closeMatterBridgePage = () => {
  cleanup();
  matterBridgeStore.stopWatching();
  vi.useRealTimers();
};

// more and cards only where the problem has them: the lines after the first, and the items of its list.
export const problems = () => screen.queryAllByTestId('page-error').map((problem) => {
  const [todo, ...more] = [...problem.querySelectorAll('.matterBridge-problemTodo')].map((line) => line.textContent);
  const cards = [...problem.querySelectorAll('.matterBridge-problemList li')].map((item) => item.textContent);
  return {
    variant: problem.dataset.variant,
    head: (problem.querySelector('.matterBridge-problemHead') ?? problem).textContent,
    todo,
    ...(more.length > 0 && { more }),
    ...(cards.length > 0 && { cards }),
  };
});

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
