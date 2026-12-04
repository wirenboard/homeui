import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import type { BridgeDialogProps } from '../../types';
import { DialogError } from '../common';

export const ResetDialog = observer(({ isOpened, onClose }: BridgeDialogProps) => {
  const { t } = useTranslation();
  const { isResetting, hasResetFailed } = matterBridgeStore;
  const fabricsCount = matterBridgeStore.status?.fabrics.length ?? 0;

  return (
    <Confirm
      isOpened={isOpened}
      heading={t('matter-bridge.labels.reset-heading')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.reset-confirm')}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={isResetting}
      isOverlayCloseDisabled={isResetting}
      closeCallback={() => {
        // Escape too: a failure forgotten before the answer would show in the next dialog.
        if (isResetting) {
          return;
        }
        onClose();
        matterBridgeStore.forgetDialogFailures();
      }}
      confirmCallback={async () => {
        if (await matterBridgeStore.resetBridge()) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">
        {fabricsCount > 0
          ? t('matter-bridge.labels.reset-fabrics', { count: fabricsCount })
          : t('matter-bridge.labels.reset-no-fabrics')}
      </p>
      {fabricsCount > 0 && <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-apps')}</p>}
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-ids')}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.reset-keeps')}</p>
      {hasResetFailed && <DialogError>{t('matter-bridge.labels.reset-failed')}</DialogError>}
    </Confirm>
  );
});
