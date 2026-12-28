// @vitest-environment happy-dom
import { render, screen, fireEvent, waitFor } from '@/test/render';
import LogsPage from './logs';

const { storeMock, downloadFileMock } = vi.hoisted(() => ({
  storeMock: {
    logs: [] as any[],
    services: [] as string[],
    boots: [] as any[],
    isLoading: false,
    searchedUntil: null as number | null,
    loadServicesAndBoots: vi.fn().mockResolvedValue(undefined),
    loadLogs: vi.fn().mockResolvedValue(true),
    clearLogs: vi.fn(),
  },
  downloadFileMock: vi.fn(),
}));

vi.mock('@/utils/use-store', () => ({ useStore: () => storeMock }));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/stores/logs', () => ({
  LogLevel: {
    Emergency: 0, Alert: 1, Critical: 2, Error: 3,
    Warning: 4, Notice: 5, Info: 6, Debug: 7,
  },
  LogsStore: vi.fn(),
}));
vi.mock('@/utils/download', () => ({ downloadFile: downloadFileMock }));
vi.mock('@/common/links', () => ({ documentation: { en: { logs: '#logs' } } }));
vi.mock('@/common/constants', () => ({
  RpcErrorCode: { Parse: -32700, Server: -32000, Timeout: -32600 },
}));
vi.mock('@/layouts/page', () => ({
  PageLayout: ({ children, title, errors, actions }: any) => (
    <div data-testid="page-layout">
      <h1>{title}</h1>
      {errors?.map((e: any, i: number) => (
        <div key={i} data-testid="page-error">{e.text}</div>
      ))}
      <div data-testid="actions">{actions}</div>
      {children}
    </div>
  ),
}));
vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  Button: ({ onClick, disabled, ...rest }: any) => (
    <button data-testid="download-btn" disabled={disabled} onClick={onClick}>
      {rest.icon && <rest.icon />}
    </button>
  ),
  Tooltip: ({ children }: any) => <>{children}</>,
}));
vi.mock('react-infinite-scroll-component', () => ({
  default: ({ children, endMessage, hasMore, next }: any) => (
    <div data-testid="infinite-scroll">
      {children}
      {!hasMore && endMessage}
      <button data-testid="load-more" onClick={() => next()} />
    </div>
  ),
}));
vi.mock('./componentns/filters', () => ({
  LogsFilters: ({ filter, onFilterChange }: any) => (
    <div data-testid="logs-filters">
      <span data-testid="filter-json">{JSON.stringify(filter)}</span>
      <button
        data-testid="change-filter"
        onClick={() => onFilterChange({ ...filter, service: 'wb-rules', levels: [3, 4] })}
      />
    </div>
  ),
}));
vi.mock('@wirenboard/ui-kit/icons', async (importOriginal) => ({
  ...await importOriginal<object>(),
  DownloadIcon: () => <span data-testid="download-icon" />,
}));

describe('LogsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMock.logs = [];
    storeMock.isLoading = false;
    storeMock.searchedUntil = null;
    storeMock.loadServicesAndBoots.mockResolvedValue(undefined);
    storeMock.loadLogs.mockResolvedValue(true);
  });

  test('renders page title', async () => {
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByRole('heading')).toHaveTextContent('logs.title'));
  });

  test('calls loadServicesAndBoots on mount', async () => {
    render(<LogsPage />);
    await waitFor(() => expect(storeMock.loadServicesAndBoots).toHaveBeenCalled());
  });

  test('calls loadLogs on mount', async () => {
    render(<LogsPage />);
    await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
  });

  test('disables download button when no logs', async () => {
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByTestId('download-btn')).toBeDisabled());
  });

  test('enables download button when logs present', async () => {
    storeMock.logs = [{ time: 1700000000000, level: 6, msg: 'ok', service: 'svc' }];
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByTestId('download-btn')).not.toBeDisabled());
  });

  test('renders filters when no errors', async () => {
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByTestId('logs-filters')).toBeInTheDocument());
  });

  test('hides filters on services error', async () => {
    storeMock.loadServicesAndBoots.mockRejectedValue(new Error('fail'));
    storeMock.loadLogs.mockReturnValue(new Promise(() => {}));
    render(<LogsPage />);
    await screen.findByTestId('page-error');
    expect(screen.queryByTestId('logs-filters')).not.toBeInTheDocument();
  });

  test('shows error on loadServicesAndBoots failure', async () => {
    storeMock.loadServicesAndBoots.mockRejectedValue(new Error('fail'));
    storeMock.loadLogs.mockReturnValue(new Promise(() => {}));
    render(<LogsPage />);
    const err = await screen.findByTestId('page-error');
    expect(err).toHaveTextContent('logs.errors.services');
  });

  test('shows error on loadLogs non-RPC failure', async () => {
    storeMock.loadLogs.mockRejectedValue({ code: -1 });
    render(<LogsPage />);
    const err = await screen.findByTestId('page-error');
    expect(err).toHaveTextContent('logs.errors.unavailable');
  });

  test('clears logs on RPC parse error', async () => {
    storeMock.loadLogs.mockRejectedValue({ code: -32700 });
    render(<LogsPage />);
    await vi.waitFor(() => expect(storeMock.clearLogs).toHaveBeenCalled());
  });

  test('clears logs on RPC server error', async () => {
    storeMock.loadLogs.mockRejectedValue({ code: -32000 });
    render(<LogsPage />);
    await vi.waitFor(() => expect(storeMock.clearLogs).toHaveBeenCalled());
  });

  test('clears logs on RPC timeout error', async () => {
    storeMock.loadLogs.mockRejectedValue({ code: -32600 });
    render(<LogsPage />);
    await vi.waitFor(() => expect(storeMock.clearLogs).toHaveBeenCalled());
  });

  test('renders log entry with message and service', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 6, msg: 'Hello world', service: 'wb-rules' },
    ];
    render(<LogsPage />);
    await waitFor(() => {
      expect(screen.getByText('Hello world')).toBeInTheDocument();
      expect(screen.getByText('[wb-rules]')).toBeInTheDocument();
    });
  });

  test('renders empty service column for log without service', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 6, msg: 'No svc', service: '' },
    ];
    render(<LogsPage />);
    await waitFor(() => {
      expect(screen.getByText('No svc')).toBeInTheDocument();
      expect(screen.queryByText(/\[.*\]/)).not.toBeInTheDocument();
    });
  });

  test('applies warning class', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 4, msg: 'Warn msg', service: 'svc' },
    ];
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByText('Warn msg')).toHaveClass('logs-cellWarn'));
  });

  test('applies error class', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 3, msg: 'Err msg', service: 'svc' },
    ];
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByText('Err msg')).toHaveClass('logs-cellError'));
  });

  test('applies debug class', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 7, msg: 'Debug msg', service: 'svc' },
    ];
    render(<LogsPage />);
    await waitFor(() => expect(screen.getByText('Debug msg')).toHaveClass('logs-cellDebug'));
  });

  test('formats log date', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 6, msg: 'dated', service: 'svc' },
    ];
    render(<LogsPage />);
    await waitFor(() => {
      expect(
        screen.getByText(/\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}\.\d{3}/),
      ).toBeInTheDocument();
    });
  });

  test('shows no-logs message when empty and no more', async () => {
    storeMock.loadLogs.mockResolvedValue(false);
    render(<LogsPage />);
    expect(
      await screen.findByText('logs.labels.no-logs-with-filter'),
    ).toBeInTheDocument();
  });

  test('calls downloadFile on download click', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 6, msg: 'Log line', service: 'wb-rules' },
    ];
    render(<LogsPage />);
    fireEvent.click(screen.getByTestId('download-btn'));
    await waitFor(() => {
      expect(downloadFileMock).toHaveBeenCalled();
      expect(downloadFileMock.mock.calls[0][0]).toMatch(/\.log$/);
    });
  });

  test('renders multiple log entries', async () => {
    storeMock.logs = [
      { time: 1700000000000, level: 6, msg: 'First', service: 'a' },
      { time: 1700000001000, level: 4, msg: 'Second', service: 'b' },
      { time: 1700000002000, level: 3, msg: 'Third', service: 'c' },
    ];
    render(<LogsPage />);
    await waitFor(() => {
      expect(screen.getByText('First')).toBeInTheDocument();
      expect(screen.getByText('Second')).toBeInTheDocument();
      expect(screen.getByText('Third')).toBeInTheDocument();
    });
  });

  describe('search progress', () => {
    test('a load longer than a second shows the loader with the loading caption', async () => {
      storeMock.isLoading = true;
      storeMock.loadLogs.mockReturnValue(new Promise(() => {}));
      render(<LogsPage />);
      expect(await screen.findByText('common.labels.loading', { selector: 'span' }, { timeout: 2000 }))
        .toBeInTheDocument();
      expect(screen.getByRole('status', { hidden: true })).toBeInTheDocument();
    });

    test('once the search reports progress the loader shows how far it has got', async () => {
      storeMock.isLoading = true;
      storeMock.searchedUntil = 1700000000000;
      storeMock.loadLogs.mockReturnValue(new Promise(() => {}));
      render(<LogsPage />);
      expect(await screen.findByText('logs.labels.searching', undefined, { timeout: 2000 })).toBeInTheDocument();
    });

    test('a quick load shows no loader', async () => {
      render(<LogsPage />);
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
      expect(screen.queryByRole('status', { hidden: true })).not.toBeInTheDocument();
    });

    test('infinite scroll loads older logs when nothing is loading', async () => {
      render(<LogsPage />);
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getByTestId('load-more'));
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalledTimes(2));
      expect(storeMock.loadLogs.mock.calls[1][0].cursor).toEqual({ direction: 'backward' });
    });

    test('infinite scroll does not interrupt a running load', async () => {
      storeMock.isLoading = true;
      storeMock.loadLogs.mockReturnValue(new Promise(() => {}));
      render(<LogsPage />);
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalledTimes(1));
      fireEvent.click(screen.getByTestId('load-more'));
      expect(storeMock.loadLogs).toHaveBeenCalledTimes(1);
    });
  });

  describe('search params sync', () => {
    test('initializes filter from URL params', async () => {
      render(<LogsPage />, {
        initialEntries: ['/?service=wb-mqtt-serial&levels=3,4&time=1700000000&pattern=error&regex=1&case=0'],
      });
      const filterJson = JSON.parse(screen.getByTestId('filter-json').textContent);
      expect(filterJson.service).toBe('wb-mqtt-serial');
      expect(filterJson.levels).toEqual([3, 4]);
      expect(filterJson.time).toBe(1700000000);
      expect(filterJson.pattern).toBe('error');
      expect(filterJson.regex).toBe(true);
      expect(filterJson['case-sensitive']).toBe(false);
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
    });

    test('defaults filter when no URL params', async () => {
      render(<LogsPage />);
      const filterJson = JSON.parse(screen.getByTestId('filter-json').textContent);
      expect(filterJson.service).toBeNull();
      expect(filterJson.levels).toBeNull();
      expect(filterJson.time).toBeNull();
      expect(filterJson.pattern).toBe('');
      expect(filterJson.regex).toBe(false);
      expect(filterJson['case-sensitive']).toBe(true);
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
    });

    test('syncs filter change to loadLogs call', async () => {
      render(<LogsPage />);
      storeMock.loadLogs.mockClear();
      fireEvent.click(screen.getByTestId('change-filter'));
      await waitFor(() => {
        expect(storeMock.loadLogs).toHaveBeenCalled();
      });
      const callArg = storeMock.loadLogs.mock.calls[0][0];
      expect(callArg.service).toBe('wb-rules');
      expect(callArg.levels).toEqual([3, 4]);
    });

    test('passes URL-restored filter to loadLogs', async () => {
      render(<LogsPage />, {
        initialEntries: ['/?service=wb-rules&levels=3'],
      });
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
      const callArg = storeMock.loadLogs.mock.calls[0][0];
      expect(callArg.service).toBe('wb-rules');
      expect(callArg.levels).toEqual([3]);
    });

    test('initializes boot from URL params', async () => {
      render(<LogsPage />, {
        initialEntries: ['/?boot=abc123'],
      });
      const filterJson = JSON.parse(screen.getByTestId('filter-json').textContent);
      expect(filterJson.boot).toBe('abc123');
      await waitFor(() => expect(storeMock.loadLogs).toHaveBeenCalled());
    });
  });
});
