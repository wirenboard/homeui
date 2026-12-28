import { PageLayout as UiKitPageLayout } from '@wirenboard/ui-kit';
import { type PropsWithChildren } from 'react';
import { uiStore } from '@/stores/ui';
import { ExposeCheck } from './components/expose-check';
import { type PageProps } from './types';

export const PageLayout = (props: PropsWithChildren<PageProps>) => (
  <UiKitPageLayout
    {...props}
    notice={<ExposeCheck />}
    onPageTitleChange={uiStore.setCurrentPageTitle}
  />
);
