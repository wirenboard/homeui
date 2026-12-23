import { type KeyboardEvent, type ReactElement, type Ref } from 'react';

export interface TabItem {
  id: any;
  label: string | ReactElement<any, string>;
  isHidden?: boolean;
}

export interface TabsProps {
  className?: string;
  items: TabItem[];
  activeTab: any;
  isEllipsis?: boolean;
  orientation?: 'horizontal' | 'vertical';
  onTabChange: (id: any) => void;
}

export interface TabContentProps {
  tabId: any;
  className?: string;
  activeTab: any;
}

export interface UseTabsArgs {
  items: TabItem[];
  defaultTab?: any;
  onBeforeTabChange?: (next: any, current: any) => boolean | Promise<boolean>;
  onAfterTabChange?: (next: any, prev: any) => void;
}

export interface TabListProps {
  className?: string;
  activeTab: any;
  onTabChange: (_id: any) => void;
}

export interface TabProps {
  id: any;
  activeTab?: any;
  onTabChange?: (_id: any) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  buttonRef?: Ref<HTMLButtonElement>;
}

export interface HorizontalOverflow {
  isStartHidden: boolean;
  isEndHidden: boolean;
}
