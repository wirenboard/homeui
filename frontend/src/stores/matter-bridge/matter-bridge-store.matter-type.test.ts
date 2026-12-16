// @vitest-environment happy-dom
import { makePart } from '@/pages/integrations/matter-bridge/fixtures';
import { getMatterBridgeStatus, setPartMatterType } from '@/stores/matter-bridge/api';
import { resetMatterBridgeApi } from '@/test/mocks/matter-bridge-api';
import { deferred, refusedWith } from './fixtures';
import { makeStore } from './test-helpers';

vi.mock('@/stores/matter-bridge/api', () => import('@/test/mocks/matter-bridge-api'));

beforeEach(resetMatterBridgeApi);

describe('MatterBridgeStore', () => {
  describe('setMatterType', () => {
    it('asks the bridge for the type by did and pid, busy with the part until the status is read again', async () => {
      const store = makeStore();
      const part = makePart(1, 2);
      const call = deferred<void>();
      vi.mocked(setPartMatterType).mockReturnValueOnce(call.promise);

      const done = store.setMatterType(part, 'OnOffLight');
      expect(store.changingMatterTypeOf).toBe(part.key);
      expect(setPartMatterType).toHaveBeenCalledWith(part.device.did, 2, 'OnOffLight');

      call.resolve();
      expect(await done).toBe(true);
      expect(store.changingMatterTypeOf).toBeNull();
      expect(store.matterTypeRefusal).toBeNull();
      expect(getMatterBridgeStatus).toHaveBeenCalledTimes(1);
    });

    it('keeps a refusal with the part it was for, and forgets it at the next choice', async () => {
      const store = makeStore();
      const part = makePart(1, 1);
      vi.mocked(setPartMatterType).mockRejectedValueOnce(refusedWith('paired'));

      expect(await store.setMatterType(part, 'OnOffLight')).toBe(false);
      expect(store.matterTypeRefusal).toEqual({
        key: part.key, refusal: { code: 'paired', error: 'refused with paired' },
      });

      await store.setMatterType(part, 'OnOffLight');
      expect(store.matterTypeRefusal).toBeNull();
    });
  });
});
