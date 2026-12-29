// Contains normalize.css, so it goes before the styles of @wirenboard/ui-kit, which override it
import 'glyphicons-only-bootstrap/css/bootstrap.min.css';
import { autorun, when } from 'mobx';
import { createRoot } from 'react-dom/client';
import { createHashRouter } from 'react-router-dom';
import { APP_NAME, APP_SHORT_NAME } from '@/common/constants';
import { registerTerminalTab } from '@/components/terminal';
import { App } from '@/layouts/app';
import { deviceManagerProxy, mqttClient } from '@/services';
import { authStore, UserRole } from '@/stores/auth';
import { daliGlobalStore } from '@/stores/dali';
import { dashboardsStore } from '@/stores/dashboards';
import { registerRulesTab, rulesStore } from '@/stores/rules';
import { HttpsSetupPhase, uiStore } from '@/stores/ui';
import { guardAgainstBrowserTranslate } from '@/utils/browser-translate-guard';
import { CertificateStatus, findHttpsRedirectTarget, switchToHttps } from '@/utils/https-utils';
import { polyfillsReady } from './polyfills';
import { routes } from './router/routes';
import './i18n/config';

// Stale assets after a rebuild — reload to pick up the new HTML with fresh hashes
window.addEventListener('vite:preloadError', () => {
  // The MQTT client reloads the page by itself, but only if the server responds
  if (!mqttClient.isLoadingLibrary) {
    window.location.reload();
  }
});

guardAgainstBrowserTranslate();

const root = createRoot(document.getElementById('root'));

// createHashRouter() runs authGuard at once, so build the router only if we stay on this host:
// the session cookie is host-bound, and the switch usually sends us to another hostname.
polyfillsReady
  .then(() => {
    root.render(<App />);
    return findHttpsRedirectTarget();
  })
  .then((deviceInfo) => {
    if (!deviceInfo) {
      return false;
    }
    if (deviceInfo.https_cert !== CertificateStatus.VALID) {
      // Issuing a certificate takes minutes — say so on the loader
      uiStore.setHttpsSetupPhase(HttpsSetupPhase.IssuingCertificate);
    }
    return switchToHttps(deviceInfo);
  })
  .catch((err) => {
    console.warn('Failed to switch to HTTPS', err);
    return false;
  })
  .then((isRedirectingToHttps) => {
    if (!isRedirectingToHttps) {
      uiStore.setHttpsSetupPhase(HttpsSetupPhase.Done);
      root.render(<App router={createHashRouter(routes)} />);
      return;
    }
    // Some browsers (iPadOS/iOS Safari) can silently refuse to navigate to an untrusted
    // cert without unloading the page. If we're still here after a while, give up and
    // carry on over the current origin.
    setTimeout(() => {
      if (uiStore.httpsSetupPhase !== HttpsSetupPhase.Done) {
        uiStore.setHttpsSetupPhase(HttpsSetupPhase.Done);
        root.render(<App router={createHashRouter(routes)} />);
      }
    }, 8000);
  })
  .catch((err) => {
    console.error('Failed to start the app', err);
  });

// The bfcache can bring back a page we redirected away from — say the user pressed Back on a
// certificate warning. Start the switch over instead of serving the app over http.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && uiStore.httpsSetupPhase !== HttpsSetupPhase.Done) {
    window.location.reload();
  }
});

let connectToMqtt = true;
when(() => authStore.isAuthenticated).then(() => {
  if (connectToMqtt) {
    const loginUrl = new URL('/mqtt', location.origin);
    loginUrl.protocol = loginUrl.protocol.replace('http', 'ws');
    const user = localStorage['user'];
    const password = localStorage['password'];

    mqttClient.reconnect(loginUrl.href, user, password);

    registerTerminalTab();

    mqttClient.whenConnected()
      .then(() => {
        rulesStore.subscribeRulesLogs();
        rulesStore.subscribeRuleDebugging();
        registerRulesTab();
        daliGlobalStore.refresh().catch((err) => {
          console.warn('Failed to load DALI gateways on startup', err);
        });
        return dashboardsStore.loadData();
      })
      .catch(() => {
        console.error('app.errors.load');
      });

    connectToMqtt = false;
  }
});

autorun(() => {
  const name = dashboardsStore.description;
  const appTitle = name ? `${name} | ${APP_SHORT_NAME || APP_NAME}` : APP_NAME;
  const pageTitle = uiStore.showPageInTitle ? uiStore.currentPageTitle : '';
  document.title = pageTitle ? `${pageTitle} – ${appTitle}` : appTitle;
});

mqttClient.whenConnected().then(async () => {
  if (authStore.hasRights(UserRole.Admin)) {
    return deviceManagerProxy.Stop().catch(() => {});
  }
});
