import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { configuratorStore } from '@/stores/device-configurator';

// The device and its part in the address, ?did=<did>&pid=<pid>: a link from another page opens them.
// Read once the config is loaded; after that the address follows the selection, so it can be copied.
export const useDeviceLink = (onMissing: () => void) => {
  const [params, setParams] = useSearchParams();
  const link = useRef({ did: params.get('did'), pid: Number(params.get('pid')) || undefined });
  const [isRead, setIsRead] = useState(false);
  const { isOverview, selection } = configuratorStore;
  const did = isOverview ? undefined : configuratorStore.selected?.did;
  const pid = did ? selection?.pid : undefined;

  useEffect(() => {
    const nextPid = pid ? String(pid) : null;
    if (!isRead || (params.get('did') === (did ?? null) && params.get('pid') === nextPid)) {
      return;
    }
    // Replaced, not pushed: Back leaves the page instead of walking every click in the list.
    setParams(did ? { did, ...(nextPid ? { pid: nextPid } : {}) } : {}, { replace: true });
  }, [isRead, did, pid]);

  return () => {
    const target = link.current;
    if (target.did) {
      const device = configuratorStore.devices.find((item) => item.did === target.did);
      if (device) {
        configuratorStore.select({ id: device.id, ...(target.pid ? { pid: target.pid } : {}) });
      } else {
        onMissing();
      }
    }
    setIsRead(true);
  };
};
