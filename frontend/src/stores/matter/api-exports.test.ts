import { request } from '@/utils/request';
import { setMatterExport } from './api';

vi.mock('@/utils/request', () => ({ request: { post: vi.fn() } }));

// The body is the contract of POST /exports of the bridge (Р92): only the device given changes.
describe('setMatterExport', () => {
  it('posts the switch of one device by its did to the bridge', async () => {
    vi.mocked(request.post).mockResolvedValue({ data: { version: 1, default: true, devices: {} } });

    await setMatterExport('c57426fe-261203144000-4d914145-f5d9-4ad9-b366-000000000010', false);

    expect(request.post).toHaveBeenCalledWith('/matter-bridge/exports', {
      devices: { 'c57426fe-261203144000-4d914145-f5d9-4ad9-b366-000000000010': { enabled: false } },
    });
  });
});
