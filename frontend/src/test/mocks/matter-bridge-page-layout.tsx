import type { PropsWithChildren } from 'react';
import type { PageProps } from '@/layouts/page';

// Like page-layout.tsx, plus data-variant (tests check the colour of a line) and the no-rights page.
const PageLayoutMock = ({
  children, title, actions, errors, isLoading, hasRights,
}: PropsWithChildren<PageProps>) => (
  <div>
    {hasRights === false && <div data-testid="access-denied" />}
    {isLoading && hasRights !== false && <div data-testid="loading" />}
    <h1>{title}</h1>
    <div data-testid="actions">{actions}</div>
    {errors?.map((e, i) => <div key={i} data-testid="page-error" data-variant={e.variant}>{e.text}</div>)}
    {children}
  </div>
);

export { PageLayoutMock as PageLayout };
