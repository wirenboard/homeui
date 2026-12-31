// @vitest-environment happy-dom
import {
  checkFabricLink, getMatterBridgeStatus, openMatterWindow, setMatterBridgeSettings,
} from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import { makeStatus, refusedWith } from './fixtures';
import { makeStore, poll } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

const NO_NETWORK = {
  code: 'no_network', reason: 'no network card has an IPv6 address yet', cards: [], advice: null,
};
const IPV6_OFF = {
  code: 'ipv6_disabled', reason: 'IPv6 is switched off on a connected network card', cards: [], advice: null,
};
const UNREAD_FILE = {
  code: 'connector_config_unread', path: '/etc/wb-mqtt-matter-bridge.conf', reason: 'Unexpected end of JSON input',
  has_last_good: true, bad_path: null, bad_at: null,
};

describe('MatterBridgeStore', () => {
  describe('a refusal of pairing and of a link check', () => {
    it.each([
      { refused: 'no_network', now: 'the same code', networkError: NO_NETWORK, isKept: true },
      { refused: 'no_network', now: 'another code', networkError: IPV6_OFF, isKept: false },
      { refused: 'no_network', now: 'no code', networkError: null, isKept: false },
      { refused: 'not_started', now: 'no code', networkError: null, isKept: true },
    ])('keeps a refusal with $refused when the bridge then says $now: $isKept', async ({
      refused, networkError, isKept,
    }) => {
      const store = makeStore();
      vi.mocked(openMatterWindow).mockRejectedValueOnce(refusedWith(refused));
      vi.mocked(checkFabricLink).mockRejectedValueOnce(refusedWith(refused));
      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({ network_error: NO_NETWORK }));
      await store.openWindow();
      await store.checkLink(3);
      expect({ pair: store.refused.pair?.code, check: store.refused.check?.[3]?.code })
        .toEqual({ pair: refused, check: refused });

      await poll(store, makeStatus({ network_error: networkError }));

      expect({ pair: store.refused.pair?.code, check: store.refused.check?.[3]?.code })
        .toEqual(isKept ? { pair: refused, check: refused } : {});
    });
  });

  describe('a refused setting while the connector config is unread', () => {
    it.each([
      { now: 'is still unread', brokenFile: UNREAD_FILE, isKept: true },
      { now: 'is read again', brokenFile: null, isKept: false },
    ])('keeps the refusal while the bridge waits for the network and the file $now: $isKept', async ({
      brokenFile, isKept,
    }) => {
      const store = makeStore();
      vi.mocked(setMatterBridgeSettings).mockRejectedValueOnce(refusedWith('connector_config_unread', 503));
      vi.mocked(getMatterBridgeStatus).mockResolvedValue(makeStatus({
        network_error: NO_NETWORK, connector_config_error: UNREAD_FILE,
      }));
      await store.setSettings({ name_in_model: false });
      expect(store.refused.settings?.code).toBe('connector_config_unread');

      await poll(store, makeStatus({ network_error: NO_NETWORK, connector_config_error: brokenFile }));

      expect(store.refused.settings?.code).toBe(isKept ? 'connector_config_unread' : undefined);
    });
  });
});
