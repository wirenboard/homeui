import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { fabricDisplayLabel } from '../../utils';
import { DialogError } from '../common';
import type { UnpairDialogProps } from './types';

// Unpairing in the app comes first: not every app acts on Leave, some keep the bridge as offline.
export const UnpairDialog = observer(({ fabric, onClose }: UnpairDialogProps) => {
  const { t } = useTranslation();
  const isUnpairing = matterBridgeStore.unpairingIndex !== null;

  return (
    <Confirm
      isOpened={fabric !== null}
      heading={t('matter-bridge.labels.unpair-heading')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.unpair-here')}
      cancelLabel={t('common.buttons.close')}
      isLoading={isUnpairing}
      isOverlayCloseDisabled={isUnpairing}
      closeCallback={() => {
        // Escape too: a failure forgotten before the answer would show in the next dialog.
        if (isUnpairing) {
          return;
        }
        onClose();
        matterBridgeStore.forgetDialogFailures();
      }}
      confirmCallback={async () => {
        if (fabric && await matterBridgeStore.unpair(fabric.index)) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">
        {t('matter-bridge.labels.unpair-where', { label: fabric ? fabricDisplayLabel(fabric, t) : '' })}
      </p>
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.unpair-why')}</p>
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.unpair-code')}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.unpair-here-note')}</p>
      {/* Off the network only, not merely unanswered: then the app hears no Leave. */}
      {matterBridgeStore.status?.network_error && (
        <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.unpair-offline')}</p>
      )}
      {matterBridgeStore.hasUnpairFailed && <DialogError>{t('matter-bridge.labels.unpair-failed')}</DialogError>}
    </Confirm>
  );
});
