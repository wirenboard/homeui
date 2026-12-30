// @vitest-environment happy-dom
import { editorProxyMock } from '@/test/mocks/services';
import { ApiError, ErrorCode, request } from '@/utils/request';
import { createLanguageService } from './language-service';
import { loadLanguageService } from './load-language-service';

vi.mock('@/services', () => import('@/test/mocks/services'));
vi.mock('./language-service', () => ({ createLanguageService: vi.fn(() => 'service') }));

describe('loadLanguageService', () => {
  const get = vi.spyOn(request, 'get');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const params = { path: 'a.ts', onImportsChange: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('gives the types and the modules of the controller to the service', async () => {
    get.mockResolvedValue({ data: 'declare var dev: any;' });
    expect(await loadLanguageService(params)).toBe('service');
    expect(get).toHaveBeenCalledWith('/wb-rules/types/wb-rules.d.ts', expect.anything());
    const [[options]] = vi.mocked(createLanguageService).mock.calls;
    expect(options).toMatchObject({ ...params, types: 'declare var dev: any;' });
    options.resolveModule('a.ts', './lib');
    expect(editorProxyMock.ResolveModule).toHaveBeenCalledWith({ from: 'a.ts', specifier: './lib' });
  });

  test.each([
    { status: 404 },
    { status: 502, code: ErrorCode.HTMLResponse },
  ])('is silent when wb-rules has no types: %o', async (error) => {
    get.mockRejectedValue(new ApiError(error));
    expect(await loadLanguageService(params)).toBeNull();
    expect(createLanguageService).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  test('reports an unexpected failure', async () => {
    const error = new Error('Failed to fetch dynamically imported module');
    get.mockRejectedValue(error);
    expect(await loadLanguageService(params)).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.any(String), error);
  });
});
