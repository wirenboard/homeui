import { didOf } from '@/pages/integrations/matter-bridge/fixtures';
import { request } from '@/utils/request';
import {
  changeMatterCode, checkFabricLink, closeMatterWindow, getMatterBridgeStatus, openMatterWindow, pairingQrUrl,
  resetMatterBridge, setLocalFabricLabel, setMatterBridgeExport, setMatterBridgeSettings, unpairFabric,
} from './api';

vi.mock('@/utils/request', () => import('@/test/mocks/request'));

// The paths and bodies are the contract of the HTTP API of the bridge: every request goes under /matter-bridge/.
const DID = didOf(10);

describe('the requests the page sends to the bridge', () => {
  beforeEach(() => {
    vi.mocked(request.get).mockReset().mockResolvedValue({ data: {} });
    vi.mocked(request.post).mockReset().mockResolvedValue({ data: { ok: true } });
  });

  it('reads the state of the bridge with GET /matter-bridge/status', async () => {
    await getMatterBridgeStatus();

    expect(vi.mocked(request.get).mock.calls).toStrictEqual([['/matter-bridge/status']]);
  });

  it.each([
    ['opening the window', () => openMatterWindow(), ['/matter-bridge/pair']],
    ['closing the window', () => closeMatterWindow(), ['/matter-bridge/pair/close']],
    ['changing the code', () => changeMatterCode(), ['/matter-bridge/pair/new-code']],
    ['resetting the bridge', () => resetMatterBridge(), ['/matter-bridge/reset']],
    ['unpairing fabric 3', () => unpairFabric(3), ['/matter-bridge/unpair', { index: 3 }]],
    ['checking the link of fabric 3', () => checkFabricLink(3), ['/matter-bridge/fabric-check', { index: 3 }]],
    [
      'labelling fabric 3',
      () => setLocalFabricLabel(3, 'Hall'),
      ['/matter-bridge/local-fabric-label', { index: 3, localFabricLabel: 'Hall' }],
    ],
    [
      'saving a setting',
      () => setMatterBridgeSettings({ detailed_journal: false }),
      ['/matter-bridge/settings', { detailed_journal: false }],
    ],
    // Only the device given changes, by its did.
    [
      'throwing the switch of a device',
      () => setMatterBridgeExport(DID, false),
      ['/matter-bridge/exports', { devices: { [DID]: { enabled: false } } }],
    ],
  ] as const)('posts %s to its path with its body', async (_what, send, call) => {
    await send();

    expect(vi.mocked(request.post).mock.calls).toStrictEqual([call]);
  });

  it('points the code picture at the bridge, with the version encoded', () => {
    expect(pairingQrUrl('a b/c')).toBe('/matter-bridge/pairing.svg?v=a%20b%2Fc');
  });
});
