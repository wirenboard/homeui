import type { ProblemsTab } from './problems-tab';

export interface ConsoleState {
  tabId: string | null;
  isVisible: boolean;
}

export interface ProblemListProps {
  tab: ProblemsTab;
}
