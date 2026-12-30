// @vitest-environment happy-dom
import { authStoreMock } from '@/test/mocks/auth-store';
import { fireEvent, render, screen } from '@/test/render';
import WidgetsPage from './widgets';

const { dashStore, deviceStore, editor } = vi.hoisted(() => {
  const leak = { id: 'errors/leak', name: 'Leak', type: 'alarm' };
  return {
    editor: { props: null as any },
    dashStore: {
      widgets: new Map<string, any>([
        ['w1', {
          id: 'w1', name: 'Alarms', description: '', compact: false,
          cells: [{ id: 'errors', name: 'Errors', type: 'device', extra: {} }],
          associatedDashboards: [], notUsedDashboards: [],
        }],
      ]),
      dashboards: new Map(),
      isLoading: false,
      isShowWidgetsPage: true,
    },
    deviceStore: {
      cells: new Map([[leak.id, leak]]),
      devices: new Map([['errors', { id: 'errors', name: 'Errors', visibleCells: [leak] }]]),
      widgetTopics: [{ label: 'Errors', options: [] }],
    },
  };
});

vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  ...await import('@/test/mocks/tooltip'),
}));
vi.mock('@/layouts/page', () => import('@/test/mocks/page-layout'));
vi.mock('@/components/cell', () => ({
  Cell: ({ cell }: any) => <div data-testid="cell">{cell.id}</div>,
  CellHistory: () => null,
}));
vi.mock('@/pages/dashboards/[slug]', () => ({
  WidgetEdit: (props: any) => {
    editor.props = props;
    return null;
  },
  WidgetDelete: () => null,
}));
vi.mock('@/stores/dashboards', () => ({ dashboardsStore: dashStore, Widget: class {} }));
vi.mock('@/stores/devices', () => ({ devicesStore: deviceStore }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));

describe('WidgetsPage with a whole device in a widget', () => {
  beforeEach(() => {
    authStoreMock.hasRights.mockReturnValue(true);
    render(<WidgetsPage />);
  });

  test('lists the controls of the device in the table', () => {
    expect(screen.getByText('Leak')).toBeDefined();
    expect(screen.getByText('alarm')).toBeDefined();
    expect(screen.getByTestId('cell').textContent).toBe('errors/leak');
    expect(screen.queryByText('Errors')).toBeNull();
  });

  test('shows the controls of the device in the card view', () => {
    fireEvent.click(screen.getByLabelText('widgets.buttons.widget-view'));

    expect(screen.getByTestId('cell').textContent).toBe('errors/leak');
    expect(screen.queryByText('Errors')).toBeNull();
  });

  test('offers whole devices in the editor', () => {
    fireEvent.click(screen.getByLabelText('widget.buttons.edit'));

    expect(editor.props.devices).toBe(deviceStore.devices);
    expect(editor.props.topics).toBe(deviceStore.widgetTopics);
  });
});
