// @vitest-environment happy-dom
import { UiKitProvider } from '@wirenboard/ui-kit';
import { runInAction } from 'mobx';
import { Link } from 'react-router-dom';
import { authStore } from '@/stores/auth';
import { consolePanelStore } from '@/stores/console-panel';
import { uiStore } from '@/stores/ui';
import { act, fireEvent, render, screen } from '@/test/render';
import { Navigation } from './navigation';

vi.mock('@/stores/auth', async () => {
  const { observable } = await import('mobx');
  return {
    UserRole: { User: 'user', Operator: 'operator', Admin: 'admin' },
    authStore: observable({
      isAuthenticated: true,
      isAutologin: false,
      areUsersConfigured: true,
      hasRights: () => true,
      logout: vi.fn(() => Promise.resolve()),
    }, { logout: false }),
  };
});
vi.mock('@/common/constants', () => ({
  APP_NAME: 'Test', LOGO: '/logo.svg', LOGO_COMPACT: '/logo-round.svg', HIDE_COMPACT_MENU: false,
}));
vi.mock('@/stores/dali', () => ({ daliGlobalStore: { reset: vi.fn() } }));
vi.mock('@/stores/dashboards', () => ({
  dashboardsStore: { dashboardsList: [], isShowWidgetsPage: false, description: '' },
}));
vi.mock('@/stores/console-panel', () => ({ consolePanelStore: { isVisible: false, toggleVisibility: vi.fn() } }));
vi.mock('@/stores/ui', async () => {
  const { observable } = await import('mobx');
  return {
    uiStore: observable({
      isConnected: true,
      isReconnecting: false,
      buildMenu: vi.fn(),
      menuItems: [
        { id: 'settings', label: 'menu.settings', children: [{ label: 'menu.logs', url: '/settings/logs' }] },
        { label: 'menu.devices', url: '/devices' },
        { label: 'menu.hidden', url: '/hidden', isShow: false },
        {
          id: 'custom',
          label: 'menu.custom',
          children: [
            {
              label: 'menu.group',
              children: [
                { label: 'menu.nested', url: '/nested' },
                { label: 'menu.nested-hidden', url: '/nested-hidden', isShow: false },
              ],
            },
          ],
        },
      ],
    }, { buildMenu: false }),
  };
});

const setStatus = (isConnected: boolean, isReconnecting: boolean) => act(() => {
  runInAction(() => Object.assign(uiStore, { isConnected, isReconnecting }));
});

const setAuth = (state: Partial<typeof authStore>) => act(() => {
  runInAction(() => Object.assign(authStore, state));
});

const renderNavigation = (options?: Parameters<typeof render>[1]) => render(
  <UiKitProvider linkComponent={Link}><Navigation /></UiKitProvider>,
  options,
);

describe('Navigation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setStatus(true, false);
    setAuth({ isAuthenticated: true, isAutologin: false, areUsersConfigured: true, hasRights: () => true });
  });

  test('shows the visible menu items and opens the submenu of the current page', () => {
    renderNavigation({ initialEntries: ['/settings/logs'] });

    expect(screen.getByText('menu.devices')).toBeInTheDocument();
    expect(screen.queryByText('menu.hidden')).toBeNull();
    expect(screen.getByText('menu.logs').getAttribute('aria-current')).toBe('page');
  });

  test('lists the links of a nested group right in the section, without the title of the group', () => {
    renderNavigation({ initialEntries: ['/nested'] });

    expect(screen.getByText('menu.nested').getAttribute('aria-current')).toBe('page');
    expect(screen.queryByText('menu.group')).toBeNull();
    expect(screen.queryByText('menu.nested-hidden')).toBeNull();
  });

  test.each([
    ['a user who is not an admin has no debug button', { hasRights: () => false }, ['navigation.buttons.logout']],
    ['no logout button until users are configured', { areUsersConfigured: false }, ['navigation.buttons.debug']],
    ['no logout button until the user logs in', { isAuthenticated: false }, ['navigation.buttons.debug']],
    [
      'an autologin user is offered to switch to another one',
      { isAutologin: true },
      ['navigation.buttons.switch-user', 'navigation.buttons.debug'],
    ],
  ])('%s', (_title, auth, buttons) => {
    setAuth(auth as Partial<typeof authStore>);
    renderNavigation();

    expect(screen.queryAllByText(/^navigation\.buttons\./).map((el) => el.textContent)).toEqual(buttons);
  });

  test('names the state of the connection, reconnecting taking priority over disconnected', () => {
    renderNavigation();
    expect(screen.getByText('Connected')).toBeInTheDocument();

    setStatus(false, false);
    expect(screen.getByText('Disconnected')).toBeInTheDocument();

    setStatus(false, true);
    expect(screen.getByText('Connecting')).toBeInTheDocument();
  });

  test('is not rendered in the hmi mode, but still loads the menu the pages rely on', () => {
    const { container } = renderNavigation({ initialEntries: ['/dashboards/d1?hmi'] });

    expect(container.querySelector('nav')).toBeNull();
    expect(uiStore.buildMenu).toHaveBeenCalled();
  });

  test('has no logout and debug buttons in the fullscreen mode', () => {
    renderNavigation({ initialEntries: ['/devices?fullscreen'] });

    expect(screen.queryByText('navigation.buttons.logout')).toBeNull();
    expect(screen.queryByText('navigation.buttons.debug')).toBeNull();
  });

  test('logs out and toggles the console by the bottom buttons', async () => {
    renderNavigation();

    fireEvent.click(screen.getByText('navigation.buttons.debug'));
    expect(consolePanelStore.toggleVisibility).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByText('navigation.buttons.logout'));
    });
    expect(authStore.logout).toHaveBeenCalledTimes(1);
  });

  test('remembers that the menu was collapsed', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }) as unknown as MediaQueryList);
    const { unmount } = renderNavigation();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse navigation' }));
    expect(localStorage.getItem('isMenuCompact')).toBe('true');

    unmount();
    renderNavigation();
    fireEvent.click(screen.getByRole('button', { name: 'Expand navigation' }));
    expect(localStorage.getItem('isMenuCompact')).toBe('false');
    vi.restoreAllMocks();
  });
});
