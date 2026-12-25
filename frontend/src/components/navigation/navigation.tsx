import { Navigation as UiKitNavigation, type NavigationAction, type NavigationStatus } from '@wirenboard/ui-kit';
import { ConsoleIcon, LogoutIcon } from '@wirenboard/ui-kit/icons';
import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { APP_NAME, HIDE_COMPACT_MENU, LOGO, LOGO_COMPACT } from '@/common/constants';
import { UserRole, authStore } from '@/stores/auth';
import { consolePanelStore } from '@/stores/console-panel';
import { daliGlobalStore } from '@/stores/dali';
import { dashboardsStore } from '@/stores/dashboards';
import { uiStore, type MenuItemInstance } from '@/stores/ui';

const getStatus = (): NavigationStatus => {
  if (uiStore.isReconnecting) {
    return 'reconnecting';
  }
  return uiStore.isConnected ? 'connected' : 'disconnected';
};

// The kit renders one level of children, so the links of the deeper groups are listed right in the section.
const flattenLinks = (items: MenuItemInstance[]): MenuItemInstance[] => items
  .filter((item) => item.isShow !== false)
  .flatMap(({ children = [], ...item }) => [...(item.url ? [item] : []), ...flattenLinks(children)]);

export const Navigation = observer(() => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isAutologin, areUsersConfigured, hasRights, logout } = authStore;

  useEffect(() => {
    uiStore.buildMenu(dashboardsStore.dashboardsList, dashboardsStore.isShowWidgetsPage, searchParams);
  }, [dashboardsStore.dashboardsList, dashboardsStore.isShowWidgetsPage, params, i18n.language, isAuthenticated]);

  const handleLogout = () => {
    logout().then(() => {
      daliGlobalStore.reset();
      if (authStore.isAutologin) {
        // If the user is an autologin user, just show login page to select another user.
        navigate('/login');
      } else {
        const params = new URLSearchParams({
          returnState: location.pathname,
        });
        navigate(`/login?${params}`);
      }
    });
  };

  if (searchParams.has('hmi')) {
    return null;
  }

  const actions: NavigationAction[] = [];
  if (!searchParams.has('fullscreen')) {
    if (isAuthenticated && areUsersConfigured) {
      actions.push({
        id: 'logout',
        label: t(isAutologin ? 'navigation.buttons.switch-user' : 'navigation.buttons.logout'),
        icon: LogoutIcon,
        isDanger: true,
        onClick: handleLogout,
      });
    }
    if (hasRights(UserRole.Admin)) {
      actions.push({
        id: 'debug',
        label: t('navigation.buttons.debug'),
        icon: ConsoleIcon,
        isExpanded: consolePanelStore.isVisible,
        onClick: () => consolePanelStore.toggleVisibility(),
      });
    }
  }

  return (
    <UiKitNavigation
      items={uiStore.menuItems.map((item) => ({
        ...item,
        label: t(item.label),
        children: item.children && flattenLinks(item.children).map((child) => ({ ...child, label: t(child.label) })),
      }))}
      currentPath={location.pathname}
      logo={<img src={LOGO} alt={APP_NAME} />}
      logoCompact={<img src={LOGO_COMPACT} alt={APP_NAME} />}
      status={getStatus()}
      description={dashboardsStore.description}
      actions={actions}
      defaultOpenedItems={['dashboards-all']}
      defaultCompact={localStorage.getItem('isMenuCompact') === 'true'}
      isCollapsible={!HIDE_COMPACT_MENU}
      onCompactChange={(isCompact) => localStorage.setItem('isMenuCompact', isCompact.toString())}
    />
  );
});
