import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { closeUnlessBusy, DialogRefusal } from '../common';
import type { NewCodeDialogProps } from './types';

export const NewCodeDialog = observer(({ isOpened, onClose }: NewCodeDialogProps) => {
  const { t } = useTranslation();
  const { isRenewingCode } = matterBridgeStore;

  return (
    <Confirm
      isOpened={isOpened}
      heading={t('matter-bridge.labels.new-code-heading')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.new-code-confirm')}
      cancelLabel={t('matter-bridge.buttons.new-code-cancel')}
      isLoading={isRenewingCode}
      isOverlayCloseDisabled={isRenewingCode}
      closeCallback={closeUnlessBusy(isRenewingCode, onClose)}
      confirmCallback={async () => {
        if (await matterBridgeStore.changeCode()) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.new-code-why')}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.new-code-cost')}</p>
      <DialogRefusal action="new_code" />
    </Confirm>
  );
});
