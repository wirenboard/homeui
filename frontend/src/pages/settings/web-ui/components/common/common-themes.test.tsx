// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { Theme } from '@/stores/ui/types';
import { CommonSettings } from './common';

const { builtThemes, uiMock } = vi.hoisted(() => ({
  builtThemes: [] as string[],
  uiMock: {
    theme: 'light',
    showPageInTitle: true,
    setTheme: vi.fn(),
    setShowPageInTitle: vi.fn(),
  },
}));

vi.mock('@/stores/auth', () => ({
  authStore: { hasRights: vi.fn(() => true) },
  UserRole: { Operator: 'operator' },
}));
vi.mock('@/stores/dashboards', () => ({ dashboardsStore: { description: '', setDescription: vi.fn() } }));
vi.mock('@/stores/ui', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, themes: builtThemes, uiStore: uiMock };
});
vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  Button: ({ label, onClick }: any) => <button onClick={onClick}>{label}</button>,
  FormFieldGroup: ({ children }: any) => <fieldset>{children}</fieldset>,
  FormButtonGroup: ({ children }: any) => <div>{children}</div>,
  BooleanField: ({ title }: any) => <label>{title}</label>,
  StringField: ({ title }: any) => <label>{title}</label>,
  OptionsField: ({ title, value, options, onChange }: any) => (
    <select data-testid={`opt-${title}`} value={value} onChange={(e: any) => onChange(e.target.value)}>
      {options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  ),
}));

const setBuiltThemes = (themes: Theme[]) => builtThemes.splice(0, builtThemes.length, ...themes);

const queryThemeSelect = () => screen.queryByTestId('opt-web-ui-settings.labels.theme');

describe('CommonSettings theme selector', () => {
  test('is hidden when the build has a single theme', () => {
    setBuiltThemes([Theme.Dark]);
    render(<CommonSettings />);
    expect(queryThemeSelect()).toBeNull();
  });

  test('offers only the themes of the build, in their build order', () => {
    setBuiltThemes([Theme.Bootstrap, Theme.Light]);
    render(<CommonSettings />);
    const options = Array.from(queryThemeSelect().querySelectorAll('option'));
    expect(options.map((o) => [o.value, o.textContent])).toEqual([
      [Theme.Bootstrap, 'Bootstrap'],
      [Theme.Light, 'web-ui-settings.labels.theme-light'],
    ]);
  });

  test('is shown with every theme in the default build', () => {
    setBuiltThemes(Object.values(Theme));
    render(<CommonSettings />);
    expect(queryThemeSelect().querySelectorAll('option')).toHaveLength(Object.values(Theme).length);
  });
});
