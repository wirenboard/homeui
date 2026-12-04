import type { PropsWithChildren } from 'react';
import type { PageProps } from '@/layouts/page';

// A copy of page-layout.tsx of 04.12.2026, plus data-variant - the colour of a line over the page is what some
// tests are about - and the page of missing rights in place of the spinner, as the real layout draws it.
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
