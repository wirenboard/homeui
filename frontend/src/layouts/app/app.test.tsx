// @vitest-environment happy-dom
import { act, render, screen } from '@testing-library/react';
import type * as ReactRouterDom from 'react-router-dom';
import { HttpsSetupPhase, uiStore } from '@/stores/ui';
import { App } from './app';

const { i18n } = vi.hoisted(() => ({ i18n: { language: 'en' } }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n }),
  initReactI18next: { type: '3rdParty', init: vi.fn() },
}));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...await importOriginal<typeof ReactRouterDom>(),
  RouterProvider: () => <div data-testid="router" />,
}));

describe('App', () => {
  beforeEach(() => {
    i18n.language = 'en';
    uiStore.setHttpsSetupPhase(HttpsSetupPhase.Checking);
  });

  it('shows the components of the ui-kit in the language of the app', () => {
    i18n.language = 'ru';
    uiStore.setHttpsSetupPhase(HttpsSetupPhase.Done);

    render(<App router={{} as ReturnType<typeof ReactRouterDom.createHashRouter>} />);

    expect(screen.getByText('Перейти к содержанию')).toBeDefined();
  });

  it('names the connection check while it is unknown whether HTTPS is going to be set up', () => {
    render(<App />);

    expect(screen.getByText('common.labels.checking-connection')).toBeDefined();
  });

  it('names the HTTPS setup once a certificate is being issued', () => {
    uiStore.setHttpsSetupPhase(HttpsSetupPhase.IssuingCertificate);

    render(<App />);

    expect(screen.getByText('common.labels.setting-up-https')).toBeDefined();
  });

  it('keeps the loader until both the HTTPS setup is done and the router is built', () => {
    const router = {} as ReturnType<typeof ReactRouterDom.createHashRouter>;

    const { rerender } = render(<App router={router} />);
    expect(screen.queryByTestId('router')).toBeNull();

    // setHttpsSetupPhase mutates a mobx observable directly, outside any RTL-wrapped event, so the
    // observer's resulting re-render must be wrapped by hand or React warns about it.
    act(() => {
      uiStore.setHttpsSetupPhase(HttpsSetupPhase.Done);
    });
    rerender(<App />);
    expect(screen.queryByTestId('router')).toBeNull();

    rerender(<App router={router} />);
    expect(screen.getByTestId('router')).toBeDefined();
  });
});
