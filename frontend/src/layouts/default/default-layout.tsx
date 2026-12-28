import { AppLayout } from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { Suspense } from 'react';
import { Outlet, useSearchParams } from 'react-router-dom';
import { ConsolePanel } from '@/components/console-panel';
import { Navigation } from '@/components/navigation';
import { consolePanelStore } from '@/stores/console-panel';

export const DefaultLayout = observer(() => {
  const [searchParams] = useSearchParams();

  return (
    <AppLayout
      navigation={<Navigation />}
      panel={consolePanelStore.isVisible && <ConsolePanel />}
      panelPosition={consolePanelStore.position}
      isFullscreen={searchParams.has('hmi')}
    >
      <Suspense>
        <Outlet />
      </Suspense>
    </AppLayout>
  );
});
