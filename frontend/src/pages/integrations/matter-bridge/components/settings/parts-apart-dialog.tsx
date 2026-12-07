import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { DialogError } from '../common';
import type { PartsApartDialogProps } from './types';

// Asked and not thrown at once: to every app the devices of the other form are new devices.
export const PartsApartDialog = observer(({ wanted, devices, onClose }: PartsApartDialogProps) => {
  const { t } = useTranslation();
  const { isSavingSettings } = matterBridgeStore;
  // Its own and not the flag of the card: a refusal is said in the dialog that asked, and gone when it is opened again.
  const [hasFailed, setFailed] = useState(false);

  return (
    <Confirm
      isOpened={wanted !== null}
      heading={t(wanted ? 'matter-bridge.labels.form-heading-apart' : 'matter-bridge.labels.form-heading-compound')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.form-confirm')}
      cancelLabel={t('matter-bridge.buttons.form-cancel')}
      isLoading={isSavingSettings}
      isOverlayCloseDisabled={isSavingSettings}
      closeCallback={() => {
        if (isSavingSettings) {
          return;
        }
        setFailed(false);
        onClose();
      }}
      confirmCallback={async () => {
        const isSwitched = await matterBridgeStore.setSettings({ parts_apart: wanted });
        setFailed(!isSwitched);
        if (isSwitched) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.form-count', { count: devices })}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.form-cost')}</p>
      {hasFailed && <DialogError>{t('matter-bridge.labels.form-failed')}</DialogError>}
    </Confirm>
  );
});
