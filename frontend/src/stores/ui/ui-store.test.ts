// @vitest-environment happy-dom
/* eslint-disable max-lines */
import { authStore, type UserRole } from '@/stores/auth';
import { Theme } from '@/stores/ui/types';
import { getMenu } from './api';
import { getMenuItems, normalizeMenuResponse, toMenuItemInstance, mergeMenuItems } from './menu-items';
import UiStore from './ui-store';

vi.mock('@/i18n/config', () => ({ default: { language: 'en' } }));
vi.mock('@/stores/auth', () => ({
  authStore: { hasRights: vi.fn(() => true) },
  UserRole: { User: 'user', Operator: 'operator', Admin: 'admin' },
}));
vi.mock('@/stores/dashboards', () => ({ dashboardsStore: {} }));
vi.mock('./api', () => ({ getMenu: vi.fn(() => Promise.resolve([])) }));
vi.mock('@/router/legacy-redirects', () => ({
  migrateLegacyUrl: vi.fn((url: string) => url),
}));
vi.mock('@/assets/icons/desktop.svg', () => ({ default: 'DesktopIcon' }));
vi.mock('@/assets/icons/file.svg', () => ({ default: 'FileIcon' }));
vi.mock('@/assets/icons/integrations.svg', () => ({ default: 'IntegrationsIcon' }));
vi.mock('@/assets/icons/settings.svg', () => ({ default: 'SettingsIcon' }));
vi.mock('@/assets/icons/sitemap.svg', () => ({ default: 'SitemapIcon' }));
vi.mock('@/assets/icons/stats.svg', () => ({ default: 'StatsIcon' }));

const getItemMock = vi.fn(() => null);
const setItemMock = vi.fn();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: getItemMock, setItem: setItemMock },
});

describe('UiStore', () => {
  let store: UiStore;

  beforeEach(() => {
    vi.clearAllMocks();
    getItemMock.mockReturnValue(null);
    store = new UiStore();
  });

  describe('setIsConnected', () => {
    test('sets connection state', () => {
      store.setIsConnected(true);
      expect(store.isConnected).toBe(true);
      store.setIsConnected(false);
      expect(store.isConnected).toBe(false);
    });
  });

  describe('setIsReconnecting', () => {
    test('sets reconnecting state', () => {
      store.setIsReconnecting(true);
      expect(store.isReconnecting).toBe(true);
      store.setIsReconnecting(false);
      expect(store.isReconnecting).toBe(false);
    });
  });

  describe('setTheme', () => {
    test('sets theme and persists', () => {
      store.setTheme(Theme.Dark);
      expect(store.theme).toBe(Theme.Dark);
      expect(setItemMock).toHaveBeenCalledWith('theme', Theme.Dark);
    });
  });

  describe('constructor', () => {
    test('reads theme from localStorage', () => {
      getItemMock.mockReturnValue(Theme.Dark);
      const s = new UiStore();
      expect(s.theme).toBe(Theme.Dark);
    });

    test('defaults to light', () => {
      expect(store.theme).toBe(Theme.Light);
    });
  });

  describe('buildMenu', () => {
    test('builds menu from base and custom items', async () => {
      vi.mocked(getMenu).mockResolvedValue([
        { id: 'custom', url: '/custom', title: { en: 'Custom' } },
      ]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.menuItems.length).toBeGreaterThan(0);
      expect(store.menuItems.some((i) => i.url === '/custom')).toBe(true);
    });

    test('builds menu with empty custom items', async () => {
      vi.mocked(getMenu).mockResolvedValue([]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.menuItems.length).toBeGreaterThan(0);
    });

    test('caches custom items across calls', async () => {
      vi.mocked(getMenu).mockResolvedValue([]);

      await store.buildMenu([], false, new URLSearchParams());
      await store.buildMenu([], false, new URLSearchParams());

      expect(getMenu).toHaveBeenCalledTimes(1);
    });

    test('collects module ids from custom items with children', async () => {
      vi.mocked(getMenu).mockResolvedValue([
        {
          id: 'parent',
          children: [
            { id: 'mod-a', url: '/a', title: { en: 'A' } },
            { id: 'mod-b', url: '/b', title: { en: 'B' } },
          ],
        },
      ]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.modules).toEqual(['mod-a', 'mod-b']);
    });

    test('collects nested module ids', async () => {
      vi.mocked(getMenu).mockResolvedValue([
        {
          id: 'root',
          children: [
            {
              id: 'level1',
              children: [{ id: 'level2', url: '/deep', title: { en: 'Deep' } }],
            },
          ],
        },
      ]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.modules).toContain('level1');
      expect(store.modules).toContain('level2');
    });

    test('deduplicates module ids', async () => {
      vi.mocked(getMenu).mockResolvedValue([
        {
          id: 'a',
          children: [{ id: 'dup', url: '/x', title: { en: 'X' } }],
        },
        {
          id: 'b',
          children: [{ id: 'dup', url: '/y', title: { en: 'Y' } }],
        },
      ]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.modules.filter((m) => m === 'dup')).toHaveLength(1);
    });

    test('handles items without children', async () => {
      vi.mocked(getMenu).mockResolvedValue([
        { id: 'leaf', url: '/leaf', title: { en: 'Leaf' } },
      ]);

      await store.buildMenu([], false, new URLSearchParams());

      expect(store.modules).toEqual([]);
    });

    test('applies authStore role gating to custom items end-to-end', async () => {
      vi.mocked(authStore.hasRights).mockReturnValue(false);
      vi.mocked(getMenu).mockResolvedValue([
        { id: 'secret', url: '/secret', title: { en: 'Secret' }, requiredRole: 'admin' as UserRole },
      ]);
      await store.buildMenu([], false, new URLSearchParams());
      expect(authStore.hasRights).toHaveBeenCalledWith('admin');
      expect(store.menuItems.find((i) => i.url === '/secret')?.isShow).toBe(false);
    });
  });
});

describe('normalizeMenuResponse', () => {
  test('returns empty for non-array', () => {
    expect(normalizeMenuResponse(null as any)).toEqual([]);
  });

  test('flattens nested arrays', () => {
    const result = normalizeMenuResponse([
      [{ id: 'a' }, { id: 'b' }] as any,
      { id: 'c' },
    ]);
    expect(result).toHaveLength(3);
  });

  test('skips non-objects', () => {
    const result = normalizeMenuResponse(['string' as any, null as any, { id: 'a' }]);
    expect(result).toHaveLength(1);
  });
});

describe('toMenuItemInstance', () => {
  test('maps custom item to instance', () => {
    const result = toMenuItemInstance(
      { id: 'test', url: '/test', title: { en: 'Test', ru: 'Тест' } },
      'en',
    );
    expect(result).toEqual({
      id: 'test',
      url: '/test',
      label: 'Test',
      children: undefined,
    });
  });

  test('falls back to ru title', () => {
    const result = toMenuItemInstance(
      { id: 'test', title: { ru: 'Тест' } },
      'fr',
    );
    expect(result.label).toBe('Тест');
  });

  test('falls back to id when no title', () => {
    const result = toMenuItemInstance({ id: 'my-item' }, 'en');
    expect(result.label).toBe('my-item');
  });

  test('hides alice for english', () => {
    const result = toMenuItemInstance({ id: 'alice', title: { en: 'Alice' } }, 'en');
    expect(result.isShow).toBe(false);
  });

  test('shows alice for non-english', () => {
    const result = toMenuItemInstance({ id: 'alice', title: { ru: 'Алиса' } }, 'ru');
    expect(result.isShow).toBe(true);
  });

  test('normalizes url with leading slash', () => {
    const result = toMenuItemInstance({ id: 'x', url: 'no-slash' }, 'en');
    expect(result.url).toBe('/no-slash');
  });

  test('maps children recursively', () => {
    const result = toMenuItemInstance({
      id: 'parent',
      children: [{ id: 'child', title: { en: 'Child' } }],
    }, 'en');
    expect(result.children).toHaveLength(1);
    expect(result.children[0].label).toBe('Child');
  });

  test('keeps external url verbatim and flags it', () => {
    const result = toMenuItemInstance(
      { id: 'my-service', url: '/my-service/', title: { en: 'My Service' }, isExternal: true },
      'en',
    );
    expect(result.url).toBe('/my-service/');
    expect(result.isExternal).toBe(true);
  });

  test('keeps isExternal for an absolute http(s) url', () => {
    const result = toMenuItemInstance(
      { id: 'grafana', url: 'https://grafana.example/', title: { en: 'Grafana' }, isExternal: true },
      'en',
    );
    expect(result.url).toBe('https://grafana.example/');
    expect(result.isExternal).toBe(true);
  });

  test('drops isExternal/openInNewTab for an unsafe external url', () => {
    // A custom-menu item must not turn into a javascript:/open-redirect <a href>.
    for (const url of ['javascript' + ':alert(1)', '//evil.com', '/\\evil.com']) {
      const result = toMenuItemInstance({ id: 'x', url, isExternal: true, openInNewTab: true }, 'en');
      expect(result.isExternal).toBeUndefined();
      expect(result.openInNewTab).toBeUndefined();
    }
  });

  test('drops isExternal for a control-char path the browser collapses to protocol-relative', () => {
    // "/\t/evil.com" looks same-origin but a browser strips the tab, turning the
    // href into "//evil.com" (off-origin). The path must be resolved, not regex-matched.
    for (const url of ['/\t/evil.com', '/\n/evil.com', '/\r/evil.com']) {
      const result = toMenuItemInstance({ id: 'x', url, isExternal: true, openInNewTab: true }, 'en');
      expect(result.isExternal).toBeUndefined();
      expect(result.openInNewTab).toBeUndefined();
    }
  });

  test('does not set isExternal for internal items', () => {
    const result = toMenuItemInstance({ id: 'x', url: '/x' }, 'en');
    expect(result.isExternal).toBeUndefined();
  });

  test('propagates openInNewTab for external items', () => {
    const result = toMenuItemInstance(
      { id: 'my-service', url: '/my-service/', title: { en: 'My Service' }, isExternal: true, openInNewTab: true },
      'en',
    );
    expect(result.openInNewTab).toBe(true);
  });

  test('hides requiredRole item when the role is insufficient', () => {
    const hasRights = vi.fn(() => false);
    const result = toMenuItemInstance(
      { id: 'my-service', url: '/my-service/', title: { en: 'Editor' }, requiredRole: 'operator' as UserRole },
      'en',
      hasRights,
    );
    expect(hasRights).toHaveBeenCalledWith('operator');
    expect(result.isShow).toBe(false);
  });

  test('shows requiredRole item when the role is sufficient', () => {
    const hasRights = vi.fn(() => true);
    const result = toMenuItemInstance(
      { id: 'my-service', url: '/my-service/', title: { en: 'Editor' }, requiredRole: 'operator' as UserRole },
      'en',
      hasRights,
    );
    expect(hasRights).toHaveBeenCalledWith('operator');
    expect(result.isShow).not.toBe(false);
  });

  test('keeps item visible for any role when requiredRole is absent', () => {
    const denyAll = vi.fn(() => false);
    const result = toMenuItemInstance(
      { id: 'dashboard', url: '/dashboard', title: { en: 'Dashboard' } },
      'en',
      denyAll,
    );
    expect(denyAll).not.toHaveBeenCalled();
    expect(result.isShow).not.toBe(false);
  });

  test('does not re-show an item hidden by another rule even when role allows', () => {
    const allowAll = vi.fn(() => true);
    const result = toMenuItemInstance(
      { id: 'alice', title: { en: 'Alice' }, requiredRole: 'user' as UserRole },
      'en',
      allowAll,
    );
    expect(result.isShow).toBe(false);
  });

  test('propagates the role checker to children', () => {
    const hasRights = vi.fn(() => false);
    const result = toMenuItemInstance(
      {
        id: 'parent',
        children: [{ id: 'child', title: { en: 'Child' }, requiredRole: 'operator' as UserRole }],
      },
      'en',
      hasRights,
    );
    expect(result.children[0].isShow).toBe(false);
  });
});

describe('mergeMenuItems', () => {
  test('returns base items when no custom items', () => {
    const base = [{ label: 'A', url: '/a' }];
    const result = mergeMenuItems(base, []);
    expect(result).toEqual(base);
  });

  test('merges children for matching id', () => {
    const base = [{ label: 'Settings', id: 'settings', children: [{ label: 'A', url: '/a' }] }];
    const custom = [{ label: 'settings', id: 'settings', children: [{ label: 'B', url: '/b' }] }];

    const result = mergeMenuItems(base, custom);

    const settings = result.find((i) => i.id === 'settings');
    expect(settings.children).toHaveLength(2);
  });

  test('appends new custom items', () => {
    const base = [{ label: 'A', url: '/a' }];
    const custom = [{ label: 'B', id: 'b', url: '/b' }];

    const result = mergeMenuItems(base, custom);

    expect(result).toHaveLength(2);
  });

  test('filters out items without url or visible children', () => {
    const base = [{ label: 'Empty', id: 'empty' }];
    const result = mergeMenuItems(base, []);
    expect(result.find((i) => i.id === 'empty')).toBeUndefined();
  });

  test('appends external custom item preserving the flag', () => {
    const base = [{ label: 'A', url: '/a' }];
    const custom = [{ label: 'My Service', id: 'my-service', url: '/my-service/', isExternal: true }];

    const result = mergeMenuItems(base, custom);

    const ext = result.find((i) => i.id === 'my-service');
    expect(ext?.isExternal).toBe(true);
    expect(ext?.url).toBe('/my-service/');
  });

  test('merges external flags onto an existing base item by id', () => {
    const base = [{ id: 'svc', label: 'svc', url: '/svc' }];
    const custom = [{ id: 'svc', label: 'svc', url: 'https://ext.example/', isExternal: true, openInNewTab: true }];
    const result = mergeMenuItems(base, custom);
    const item = result.find((i) => i.id === 'svc');
    expect(item?.url).toBe('https://ext.example/');
    expect(item?.isExternal).toBe(true);
    expect(item?.openInNewTab).toBe(true);
  });
});

describe('admin-only base sections (integrations, rules)', () => {
  const ROLES = ['user', 'operator', 'admin'];
  const asRole = (role: string) => (required: string) => ROLES.indexOf(role) >= ROLES.indexOf(required);
  const buildFor = (role: string, custom: any[]) => {
    const hasRights = asRole(role) as (r: UserRole) => boolean;
    return mergeMenuItems(
      getMenuItems([], false, new URLSearchParams(), hasRights),
      custom.map((item) => toMenuItemInstance(item, 'en', hasRights)),
    );
  };
  const gateItem = {
    id: 'integrations',
    children: [{
      id: 'my-gate', url: '/open-my-gate', isExternal: true, title: { en: 'Gate' }, requiredRole: 'operator',
    }],
  };
  const plainItem = { id: 'integrations', children: [{ id: 'plain', url: '/plain', title: { en: 'Plain' } }] };

  test('operator sees integrations section with a gate item that requires operator', () => {
    const section = buildFor('operator', [gateItem]).find((i) => i.id === 'integrations');
    expect(section.isShow).not.toBe(false);
    expect(section.children.find((c) => c.id === 'my-gate').isShow).not.toBe(false);
  });

  test('user gets no integrations section when its only item requires operator', () => {
    expect(buildFor('user', [gateItem]).find((i) => i.id === 'integrations')).toBeUndefined();
  });

  test('custom item without requiredRole inside integrations stays admin-only', () => {
    expect(buildFor('operator', [plainItem]).find((i) => i.id === 'integrations')).toBeUndefined();
    const forAdmin = buildFor('admin', [plainItem]).find((i) => i.id === 'integrations');
    expect(forAdmin.children.find((c) => c.id === 'plain').isShow).not.toBe(false);
  });

  test('operator sees rules section with a custom operator item, but not the rule editor', () => {
    const custom = [{ id: 'rules', children: [{ id: 'r', url: '/r', title: { en: 'R' }, requiredRole: 'operator' }] }];
    const section = buildFor('operator', custom).find((i) => i.id === 'rules');
    expect(section.isShow).not.toBe(false);
    expect(section.children.find((c) => c.url === '/rules').isShow).toBe(false);
    expect(section.children.find((c) => c.id === 'r').isShow).not.toBe(false);
  });

  test('without custom items the empty integrations section is dropped for every role', () => {
    expect(buildFor('admin', []).find((i) => i.id === 'integrations')).toBeUndefined();
  });
});
