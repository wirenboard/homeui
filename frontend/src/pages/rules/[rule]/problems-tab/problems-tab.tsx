import { action, comparer, type IReactionDisposer, makeObservable, observable, reaction } from 'mobx';
import type { Problem } from '@/components/code-editor';
import i18n from '@/i18n/config';
import { consolePanelStore } from '@/stores/console-panel';
import { ProblemList } from './problem-list';
import type { ConsoleState } from './types';

const TAB_ID = 'rule-problems';

const isShown = ({ tabId, isVisible }: ConsoleState) => isVisible && tabId === TAB_ID;

const getConsoleState = (): ConsoleState => ({
  tabId: consolePanelStore.activeTabId,
  isVisible: consolePanelStore.isVisible,
});

/** The console tab of the open rule. When it closes, the console shows again what it showed before. */
export class ProblemsTab {
  public problems: Problem[] = [];
  private _before: ConsoleState;
  private _stopWatching: IReactionDisposer | null = null;

  constructor(public select: (problem: Problem) => void) {
    makeObservable(this, {
      problems: observable.struct,
      setProblems: action,
      toggle: action,
      close: action,
    });
  }

  open() {
    if (this._stopWatching) {
      return;
    }
    // After a page reload the console opens right with this tab, hence not visible before
    this._before = { ...getConsoleState(), isVisible: false };
    consolePanelStore.registerTab({
      id: TAB_ID,
      label: this._label,
      renderContent: () => <ProblemList tab={this} />,
      closable: false,
    });
    this._stopWatching = reaction(
      getConsoleState,
      (state, previous) => {
        if (isShown(state) && !isShown(previous)) {
          this._before = previous.tabId === TAB_ID ? { ...this._before, isVisible: false } : previous;
        }
      },
      { equals: comparer.structural },
    );
  }

  setProblems(problems: Problem[]) {
    this.problems = problems;
    const tab = consolePanelStore.tabs.find(({ id }) => id === TAB_ID);
    if (tab) {
      tab.label = this._label;
    }
  }

  toggle() {
    if (isShown(getConsoleState())) {
      this._restoreConsole();
    } else {
      consolePanelStore.show(TAB_ID);
    }
  }

  close() {
    this._stopWatching?.();
    this._stopWatching = null;
    if (consolePanelStore.activeTabId === TAB_ID) {
      this._restoreConsole();
    }
    consolePanelStore.unregisterTab(TAB_ID);
  }

  private get _label() {
    const { length: count } = this.problems;
    return count ? i18n.t('rules.problems.title-count', { count }) : i18n.t('rules.problems.title');
  }

  private _restoreConsole() {
    if (!this._before.isVisible) {
      consolePanelStore.hide();
    }
    consolePanelStore.setActiveTab(this._before.tabId);
  }
}
