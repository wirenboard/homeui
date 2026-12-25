import { Loader, SkipToContentButton, UiKitProvider } from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, RouterProvider } from 'react-router-dom';
import { uiKitLanguages } from '@/i18n/ui-kit-languages';
import { HttpsSetupPhase, uiStore } from '@/stores/ui';
import { type AppProps } from './types';
import './styles.css';

export const App = observer(({ router }: AppProps) => {
  const { t, i18n } = useTranslation();

  return (
    <UiKitProvider theme={uiStore.theme} locale={i18n.language} languages={uiKitLanguages} linkComponent={Link}>
      {uiStore.httpsSetupPhase !== HttpsSetupPhase.Done || !router ? (
        <div className="app-loader">
          <Loader
            caption={uiStore.httpsSetupPhase === HttpsSetupPhase.IssuingCertificate
              ? t('common.labels.setting-up-https')
              : t('common.labels.checking-connection')}
          />
        </div>
      ) : (
        <>
          <SkipToContentButton />
          <Suspense>
            <RouterProvider router={router} />
          </Suspense>
        </>
      )}
    </UiKitProvider>
  );
});
