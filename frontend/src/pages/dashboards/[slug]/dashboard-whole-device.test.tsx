// @vitest-environment happy-dom
import { Route, Routes } from 'react-router-dom';
import { devicesStore } from '@/stores/devices';
import { authStoreMock } from '@/test/mocks/auth-store';
import { mqttClientMock } from '@/test/mocks/services';
import { act, fireEvent, render, screen } from '@/test/render';
import DashboardPage from './dashboard';

const { dashStore, childProps } = vi.hoisted(() => ({
  childProps: { add: null as any, edit: null as any },
  dashStore: {
    widgets: new Map<string, any>([
      ['w1', {
        id: 'w1', name: 'Alarms', compact: false,
        cells: [
          { id: 'errors', name: 'Errors', type: 'device', extra: {} },
          { id: 'gone', name: 'Old device', type: 'device', extra: {} },
        ],
      }],
    ]),
    dashboards: new Map<string, any>([
      ['dash', { id: 'dash', name: 'Dash', widgets: [['w1']], flatWidgets: ['w1'], options: { columns: 2 } }],
    ]),
    isLoading: false,
  },
}));

vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  ...await import('@/test/mocks/tooltip'),
  Card: ({ children, actions, id }: any) => (
    <div>
      {actions?.map((a: any) => <button key={a.title} onClick={() => a.action(id)}>{a.title}</button>)}
      {children}
    </div>
  ),
}));
vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('@/i18n/config', () => ({ default: { language: 'en' } }));
vi.mock('@/layouts/page', () => import('@/test/mocks/page-layout'));
vi.mock('./components/columns-editor', () => ({ ColumnsEditor: () => null }));
vi.mock('@/components/cell', () => ({
  Cell: ({ name }: any) => <div data-testid="cell">{name}</div>,
}));
vi.mock('./components/widget-add', () => ({
  WidgetAdd: (props: any) => {
    childProps.add = props;
    return null;
  },
}));
vi.mock('./components/widget-edit', () => ({
  WidgetEdit: (props: any) => {
    childProps.edit = props;
    return null;
  },
}));
vi.mock('@/stores/dashboards', () => ({ dashboardsStore: dashStore }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));

const [[, onMessage]] = mqttClientMock.addStickySubscription.mock.calls;
const receive = (topic: string, payload: string) => act(() => {
  onMessage({ topic: `/devices/${topic}`, payload });
});
const addAlarm = (id: string, title: string) => {
  receive(`errors/controls/${id}/meta`, JSON.stringify({ type: 'alarm', title: { en: title } }));
  receive(`errors/controls/${id}`, '1');
};
const shownCells = () => screen.queryAllByTestId('cell').map((cell) => cell.textContent);
const renderPage = () => render(
  <Routes><Route path="/dashboards/:id" element={<DashboardPage />} /></Routes>,
  { initialEntries: ['/dashboards/dash'] },
);

describe('DashboardPage with a whole device in a widget', () => {
  beforeAll(() => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    authStoreMock.hasRights.mockReturnValue(true);
    receive('errors/meta', JSON.stringify({ driver: 'wb-rules', title: { en: 'Errors' } }));
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  test('follows the controls of the device in a fixed column layout', () => {
    renderPage();

    expect(shownCells()).toEqual([]);
    expect(screen.queryByText('Errors')).toBeNull();
    expect(screen.getByText('Old device')).toBeDefined();

    addAlarm('leak', 'Leak');
    addAlarm('smoke', 'Smoke');
    expect(shownCells()).toEqual(['Leak', 'Smoke']);

    receive('errors/controls/leak/meta', '');
    receive('errors/controls/leak', '');
    expect(shownCells()).toEqual(['Smoke']);
  });

  test.each([
    ['add', 'dashboard.buttons.add-widget'],
    ['edit', 'dashboard.buttons.edit-widget'],
  ] as const)('offers whole devices in the widget %s dialog', (dialog, button) => {
    renderPage();
    fireEvent.click(screen.getByText(button));

    expect(childProps[dialog].devices).toBe(devicesStore.devices);
    expect(childProps[dialog].topics[0].options[0]).toEqual({ value: 'errors', label: 'Errors' });
  });
});
