import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

// What more than one test reads off the screen.

/** The facts of a block of details, by the roles of <dt> and <dd>: [name, value] in their order. */
export const factsIn = (scope: HTMLElement): [string, string][] => {
  const values = within(scope).getAllByRole('definition');
  return within(scope).getAllByRole('term').map((term, place) => [term.textContent, values[place].textContent]);
};

/** What stands beside the name `term` in a block of details. */
export const factIn = (scope: HTMLElement, term: string) => factsIn(scope).find(([name]) => name === term)?.[1];

/** A section of the details by the key of its title. */
export const sectionOf = (title: string) => screen.getByRole('heading', { level: 4, name: title }).closest('section');

/** How `text` is drawn: in a line with the triangle, in a grey line, or plain - in a line or not in one. */
export const lineOf = (text: string, scope = document.body): 'problem' | 'quiet' | 'plain' => {
  const line = within(scope).getByText(text).closest('.matterBridge-line');
  if (line?.querySelector('svg.matterBridge-sign')) {
    return 'problem';
  }
  return line?.classList.contains('matterBridge-lineQuiet') ? 'quiet' : 'plain';
};

/** The row of a part that holds `inside`, in either layout of the card of devices. */
export const partRowOf = (inside: HTMLElement) => inside.closest<HTMLElement>('tr, li');

/** The row of each part in the card of devices: the one that holds the button of its details. */
export const partRows = () => screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.part-details/ })
  .map(partRowOf);

/** A button by its name, as a person finds it: there and free, there and locked, or not there. */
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
