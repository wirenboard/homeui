import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import type { BridgeDialogProps } from '../../types';
import { DialogError } from '../common';

export const NewCodeDialog = observer(({ isOpened, onClose }: BridgeDialogProps) => {
  const { t } = useTranslation();
  const { isRenewingCode, hasCodeFailed } = matterBridgeStore;

  return (
    <Confirm
      isOpened={isOpened}
      heading={t('matter-bridge.labels.new-code-heading')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.new-code-confirm')}
      cancelLabel={t('matter-bridge.buttons.new-code-cancel')}
      isLoading={isRenewingCode}
      isOverlayCloseDisabled={isRenewingCode}
      closeCallback={() => {
        if (isRenewingCode) {
          return;
        }
        onClose();
        matterBridgeStore.forgetDialogFailures();
      }}
      confirmCallback={async () => {
        if (await matterBridgeStore.changeCode()) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.new-code-why')}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.new-code-cost')}</p>
      {hasCodeFailed && <DialogError>{t('matter-bridge.labels.new-code-failed')}</DialogError>}
    </Confirm>
  );
});
