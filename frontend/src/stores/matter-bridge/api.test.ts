import { didOf } from '@/pages/integrations/matter-bridge/fixtures';
import { request } from '@/utils/request';
import * as api from './api';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

const DID = didOf(10);

describe('api', () => {
  beforeEach(() => {
    vi.mocked(request.get).mockReset().mockResolvedValue({ data: {} });
    vi.mocked(request.post).mockReset().mockResolvedValue({ data: { ok: true } });
  });

  it('reads the state of the bridge with GET /matter-bridge/status', async () => {
    await api.getMatterBridgeStatus();

    expect(vi.mocked(request.get).mock.calls).toStrictEqual([['/matter-bridge/status']]);
  });

  it.each([
    { name: 'openMatterWindow', args: [], call: ['/matter-bridge/pair'] },
    { name: 'closeMatterWindow', args: [], call: ['/matter-bridge/pair/close'] },
    { name: 'changeMatterCode', args: [], call: ['/matter-bridge/pair/new-code'] },
    { name: 'resetMatterBridge', args: [], call: ['/matter-bridge/reset'] },
    { name: 'unpairFabric', args: [3], call: ['/matter-bridge/unpair', { index: 3 }] },
    { name: 'checkFabricLink', args: [3], call: ['/matter-bridge/fabric-check', { index: 3 }] },
    {
      name: 'setLocalFabricLabel', args: [3, 'Hall'],
      call: ['/matter-bridge/local-fabric-label', { index: 3, localFabricLabel: 'Hall' }],
    },
    {
      name: 'setMatterBridgeSettings', args: [{ detailed_journal: false }],
      call: ['/matter-bridge/settings', { detailed_journal: false }],
    },
    {
      name: 'setMatterBridgeExport', args: [DID, false],
      call: ['/matter-bridge/exports', { devices: { [DID]: { enabled: false } } }],
    },
    {
      name: 'setMatterBridgeForm', args: [{ did: DID, pid: 2, variant: null }],
      call: ['/matter-bridge/forms', { did: DID, pid: 2, variant: null }],
    },
  ])('$name posts its body to its path', async ({ name, args, call }) => {
    await api[name](...args);

    expect(vi.mocked(request.post).mock.calls).toStrictEqual([call]);
  });
});
