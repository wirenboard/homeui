import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { DialogError } from '../common';
import type { NewCodeDialogProps } from './types';

// A dialog and not a plain button: an app that remembered the old code will offer the wrong one afterwards.
export const NewCodeDialog = observer(({ isOpened, onClose }: NewCodeDialogProps) => {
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
