import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { configuratorStore } from '@/stores/device-configurator';
import { deviceLink } from './device-link';

// The device in the address path and its part in ?pid=<pid>: a link from another page opens them.
// Read once the config is loaded; after that the address follows the selection, so it can be copied.
export const useDeviceLink = (onMissing: () => void) => {
  const { did: linkedDid } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const link = useRef({ did: linkedDid, pid: Number(params.get('pid')) || undefined });
  const [isRead, setIsRead] = useState(false);
  const { isOverview, selection } = configuratorStore;
  const did = isOverview ? undefined : configuratorStore.selected?.did;
  const pid = did ? selection?.pid : undefined;

  useEffect(() => {
    if (!isRead || (linkedDid === did && (Number(params.get('pid')) || undefined) === pid)) {
      return;
    }
    // Replaced, not pushed: Back leaves the page instead of walking every click in the list.
    navigate(deviceLink(did, pid), { replace: true });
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
