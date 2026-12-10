import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

// What more than one test reads off the screen.

export const factsIn = (scope: HTMLElement): [string, string][] => {
  const values = within(scope).getAllByRole('definition');
  return within(scope).getAllByRole('term').map((term, place) => [term.textContent, values[place].textContent]);
};

export const factIn = (scope: HTMLElement, term: string) => factsIn(scope).find(([name]) => name === term)?.[1];

export const sectionOf = (title: string) => screen.getByRole('heading', { level: 4, name: title }).closest('section');

export const lineOf = (text: string, scope = document.body): 'problem' | 'quiet' | 'plain' => {
  const line = within(scope).getByText(text).closest('.matterBridge-line');
  if (line?.querySelector('svg.matterBridge-sign')) {
    return 'problem';
  }
  return line?.classList.contains('matterBridge-lineQuiet') ? 'quiet' : 'plain';
};

export const partRowOf = (inside: HTMLElement) => inside.closest<HTMLElement>('tr, li');

export const partRows = () => screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.part-details/ })
  .map(partRowOf);

export const buttonState = (name: string): 'enabled' | 'disabled' | 'absent' => {
  const button = screen.queryByRole<HTMLButtonElement>('button', { name });
  if (!button) {
    return 'absent';
  }
  return button.disabled ? 'disabled' : 'enabled';
};

/** Each test gets the <div class="floating"> a Popup draws into, which the shell of the app gives. */
export const useFloatingRoot = () => {
  const root = document.createElement('div');
  root.className = 'floating';
  beforeEach(() => {
    document.body.append(root);
  });
  afterEach(() => {
    root.remove();
  });
};
