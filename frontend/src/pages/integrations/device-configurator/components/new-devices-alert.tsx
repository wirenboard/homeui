import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/alert';
import { CHANNEL_CLASSES, configuratorStore, ROLES, splitKey } from '@/stores/integrations/device-configurator';
import { classifyCell, deviceControls, isVirtualDevice, listDevices } from '../utils';

const DISMISSED_KEY = 'configurator-dismissed-devices';

const readDismissed = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};

export const NewDevicesAlert = observer(() => {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(readDismissed);

  const configured = new Set(Array.from(configuratorStore.usedKeys).map((key) => splitKey(key)[0]));
  const devices = listDevices(false).filter((id) => !isVirtualDevice(id)
    && !configured.has(id)
    && !dismissed.includes(id)
    && deviceControls(id).some((cell) => {
      const { types, fits } = CHANNEL_CLASSES[classifyCell(cell).cls];
      // A device with only numeric sensors and settings is not new.
      return types.length && !fits.some((role) => ROLES[role].unit);
    }));

  if (configuratorStore.isLoading || !devices.length) {
    return null;
  }

  const dismiss = () => {
    const next = [...dismissed, ...devices];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
    } catch {
      // Without storage the alert stays hidden until page reload.
    }
  };

  return (
    <Alert variant="info" size="small" className="configurator-alert" onClose={dismiss}>
      {t('configurator.labels.new-devices-count', { count: devices.length })}
    </Alert>
  );
});
