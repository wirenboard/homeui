import type { PageProps as UiKitPageProps } from '@wirenboard/ui-kit';

export type { ErrorInfo } from '@wirenboard/ui-kit';

export type PageProps = Omit<UiKitPageProps, 'notice' | 'onPageTitleChange'>;
