import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

/**
 * What the tests of the Matter Bridge page read off the screen, in the words of a person: the one place
 * that knows the classes of its own markup.
 */

/** The facts of a block of details, by the roles of <dt> and <dd>: [name, value] in their order. */
export const factsIn = (scope: HTMLElement): [string, string][] => {
  const values = within(scope).getAllByRole('definition');
  return within(scope).getAllByRole('term').map((term, place) => [term.textContent, values[place].textContent]);
};

/** What stands beside the name `term` in a block of details. */
export const factIn = (scope: HTMLElement, term: string) => factsIn(scope).find(([name]) => name === term)?.[1];

/** The value beside the name `term`, as an element: for what stands in it besides text. */
export const valueOf = (scope: HTMLElement, term: string) => {
  const place = within(scope).getAllByRole('term').findIndex((one) => one.textContent === term);
  return within(scope).getAllByRole('definition')[place];
};

/** What each value of a block of facts says, line by line: the reading or the reason, and the control under it. */
export const linesIn = (scope: HTMLElement) => within(scope).getAllByRole('definition')
  .map((value) => within(value).getAllByText(/./).map((line) => line.textContent));

/** The commands of a fabric's details, each as [what it asked, who sent it]: two lines of one fact. */
export const commandsIn = (scope: HTMLElement) => within(scope).getAllByRole('definition')
  .map((command) => [...command.querySelectorAll('.matterBridge-detailsCommand > span')]
    .map((line) => line.textContent));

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

/** For every line drawn, whether it keeps the place of the sign: lines start at one level. */
export const signPlaces = () => [...document.querySelectorAll('.matterBridge-line')]
  .map((line) => line.querySelector(':scope > .matterBridge-sign') !== null);

/** Whether the name `term` of a fact carries the triangle. */
export const isMarked = (term: string, scope = document.body) => within(scope).getAllByRole('term')
  .find((one) => one.textContent === term)
  .querySelector('svg.matterBridge-sign') !== null;

/** The row of a part that holds `inside`, in either layout of the card of devices. */
export const partRowOf = (inside: HTMLElement) => inside.closest<HTMLElement>('tr, li');

/** The row of each part in the card of devices: the one that holds the button of its details. */
const partRows = () => screen.getAllByRole('button', { name: /^matter-bridge\.buttons\.part-details/ }).map(partRowOf);

/** The name a part says of itself in `scope`, and whether it says it quieter; null - it says none. */
export const nameOf = (scope: HTMLElement = document.body) => {
  const name = scope.querySelector('.matterBridge-rowName');
  return name && { name: name.textContent, isQuiet: name.classList.contains('matterBridge-rowNameDerived') };
};

/**
 * What the row of each part says, alike in both layouts. A phone writes the zone in the button of the
 * device ("name · zone"), a wide screen under it: both read here as "name · zone". The type is the last
 * line of the row; `inDevice` - no line under the row, a part of the same device follows.
 */
export const seen = () => partRows().map((row) => ({
  device: [...row.querySelectorAll('.matterBridge-deviceLink, .matterBridge-deviceLink + .matterBridge-rowLine')]
    .map((words) => words.textContent).join(' · ') || null,
  name: nameOf(row)?.name ?? null,
  type: [...row.querySelectorAll('.matterBridge-rowLine')].pop().textContent,
  inDevice: row.classList.contains('matterBridge-rowInDevice'),
}));

/** The swatch drawn beside the reading `text`, or null when there is none. */
export const swatchOf = (text: string) => screen.getByText(text).firstElementChild;

/** The whole sentence an element stands in, such as a link inside a line. */
export const textAround = (inside: HTMLElement) => inside.parentElement.textContent;

/** The nearest box around `text`: the row a title shares with its actions. */
export const boxOf = (text: string | RegExp) => screen.getByText(text).closest('div');

/** The rows of a table after its header. */
export const dataRows = () => screen.getAllByRole('row').slice(1);

/** For each line of a row of a fabric, whether the button of an advice stands at its end. */
export const adviceLines = () => screen.getAllByRole('listitem')
  .map((line) => within(line).queryByRole('button', { name: 'matter-bridge.buttons.advice' }) !== null);

/** How the row of each part is drawn: grey for a part the bridge does not give to Matter. */
export const rowsOf = () => partRows().map((row) => (row.classList.contains('matterBridge-rowOff') ? 'grey' : 'plain'));

/** A button by its name, as a person finds it: there and free, there and locked, or not there. */
export const buttonState = (name: string): 'enabled' | 'disabled' | 'absent' => {
  const button = screen.queryByRole<HTMLButtonElement>('button', { name });
  if (!button) {
    return 'absent';
  }
  return button.disabled ? 'disabled' : 'enabled';
};

/**
 * A Popup draws through a portal into <div class="floating">, which the shell of the app gives
 * (layouts/app/app.tsx). Called at the top of a file, it gives one to each test.
 */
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
