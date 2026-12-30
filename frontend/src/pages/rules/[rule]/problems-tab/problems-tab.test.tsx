// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Problem } from '@/components/code-editor';
import { consolePanelStore } from '@/stores/console-panel';
import { ProblemsTab } from './problems-tab';

const ERROR: Problem = {
  from: 4, line: 2, severity: 'error', message: 'from the editor', isCurrent: false,
};
const WARNING: Problem = {
  from: 8, line: 3, severity: 'warning', message: 'from the controller', isCurrent: true,
};
const TAB_ID = 'rule-problems';

describe('ProblemsTab', () => {
  let tab: ProblemsTab;
  const select = vi.fn();
  const getState = () => [consolePanelStore.activeTabId, consolePanelStore.isVisible];
  const getIds = () => consolePanelStore.tabs.map(({ id }) => id);

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    ['terminal', 'rules'].forEach((id) => consolePanelStore.registerTab({ id, label: id, renderContent: () => null }));
    consolePanelStore.setActiveTab('terminal');
    consolePanelStore.hide();
    tab = new ProblemsTab(select);
  });

  afterEach(() => {
    tab.close();
    getIds().forEach((id) => consolePanelStore.unregisterTab(id));
  });

  test('adds the tab without showing the console', () => {
    tab.open();
    expect(getIds()).toEqual(['terminal', 'rules', TAB_ID]);
    expect(getState()).toEqual(['terminal', false]);
  });

  describe('leaving the editor', () => {
    test('closes the console opened by the button', () => {
      tab.open();
      tab.toggle();
      expect(getState()).toEqual([TAB_ID, true]);
      tab.close();
      expect(getIds()).toEqual(['terminal', 'rules']);
      expect(getState()).toEqual(['terminal', false]);
    });

    test.each([
      ['the button', () => tab.toggle()],
      ['a click on the tab', () => consolePanelStore.setActiveTab(TAB_ID)],
    ])('returns to the rule log shown before %s', (_name, show) => {
      consolePanelStore.show('rules');
      tab.open();
      show();
      expect(getState()).toEqual([TAB_ID, true]);
      tab.close();
      expect(getState()).toEqual(['rules', true]);
    });

    test('keeps another tab chosen after the problems', () => {
      tab.open();
      tab.toggle();
      consolePanelStore.setActiveTab('rules');
      tab.close();
      expect(getState()).toEqual(['rules', true]);
    });

    test('keeps the console closed when it was closed with the problems in it', () => {
      consolePanelStore.show('rules');
      tab.open();
      tab.toggle();
      consolePanelStore.hide();
      tab.close();
      expect(getState()).toEqual(['rules', false]);
    });

    test('closes the console reopened with the problems, the tab before them stays chosen', () => {
      consolePanelStore.show('rules');
      tab.open();
      tab.toggle();
      consolePanelStore.hide();
      consolePanelStore.toggleVisibility();
      tab.close();
      expect(getState()).toEqual(['rules', false]);
    });

    test('closes the console restored with the problems after a page reload', () => {
      consolePanelStore.show();
      sessionStorage.setItem('console-panel-active-tab', TAB_ID);
      tab.open();
      expect(getState()).toEqual([TAB_ID, true]);
      tab.close();
      expect(getState()).toEqual(['terminal', false]);
    });
  });

  test('the second press of the button brings back what was shown before', () => {
    consolePanelStore.show('rules');
    tab.open();
    tab.toggle();
    tab.toggle();
    expect(getState()).toEqual(['rules', true]);
  });

  test('lists the problems, a click selects one, no problems leave a message', () => {
    tab.open();
    const { renderContent: List } = consolePanelStore.tabs.find(({ id }) => id === TAB_ID);
    render(<List />);
    expect(screen.getByText('rules.problems.empty')).toBeTruthy();

    act(() => tab.setProblems([ERROR, WARNING]));
    const rows = screen.getAllByRole('button');
    expect(rows.map(({ textContent }) => textContent)).toEqual(['2from the editor', '3from the controller']);
    expect(rows.map((row) => row.classList.contains('ruleProblems-rowCurrent'))).toEqual([false, true]);
    fireEvent.click(rows[0]);
    expect(select).toHaveBeenCalledWith(ERROR);

    act(() => tab.setProblems([]));
    expect(screen.getByText('rules.problems.empty')).toBeTruthy();
  });

  test('has the number of problems in the title', () => {
    const getLabel = () => consolePanelStore.tabs.find(({ id }) => id === TAB_ID).label;
    tab.open();
    const label = getLabel();
    tab.setProblems([ERROR]);
    expect(getLabel()).not.toBe(label);
    tab.setProblems([]);
    expect(getLabel()).toBe(label);
  });
});
