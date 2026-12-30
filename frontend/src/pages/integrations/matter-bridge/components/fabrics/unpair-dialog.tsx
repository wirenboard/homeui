import { Confirm } from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { fabricDisplayLabel } from '../../utils';
import { closeUnlessBusy, DialogRefusal } from '../common';
import type { UnpairDialogProps } from './types';

export const UnpairDialog = observer(({ fabric, onClose }: UnpairDialogProps) => {
  const { t } = useTranslation();
  const isUnpairing = matterBridgeStore.unpairingIndex !== null;

  const label = fabric ? fabricDisplayLabel(fabric, t) : '';

  return (
    <Confirm
      isOpened={fabric !== null}
      heading={t('matter-bridge.labels.unpair-heading', { label })}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.unpair')}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={isUnpairing}
      isOverlayCloseDisabled={isUnpairing}
      closeCallback={closeUnlessBusy(isUnpairing, onClose)}
      confirmCallback={async () => {
        if (fabric && await matterBridgeStore.unpair(fabric.index)) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.unpair-advice', { label })}</p>
      {matterBridgeStore.status?.fabrics?.length === 1 && (
        <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.unpair-last')}</p>
      )}
      {matterBridgeStore.status?.network_error && (
        <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.unpair-offline')}</p>
      )}
      <DialogRefusal action="unpair" />
    </Confirm>
  );
});
