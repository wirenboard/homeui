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

// list and advice are undefined where the problem has none, which toEqual takes for absent.
export const problems = () => screen.queryAllByTestId('page-error').map((problem) => {
  const textOf = (selector: string): string | undefined => problem.querySelector(selector)?.textContent;
  const listHead = textOf('.matterBridge-problemListHead');
  return {
    variant: problem.dataset.variant,
    head: textOf('.matterBridge-problemHead') ?? problem.textContent,
    todo: textOf('.matterBridge-problemTodo'),
    list: listHead === undefined ? undefined : {
      head: listHead,
      items: [...problem.querySelectorAll('.matterBridge-problemList li')].map((item) => item.textContent),
    },
    advice: textOf('.matterBridge-problemAdvice'),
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
