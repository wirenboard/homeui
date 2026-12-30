import { Confirm } from '@wirenboard/ui-kit';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { closeUnlessBusy, DialogRefusal } from '../common';
import type { ResetDialogProps } from './types';

export const ResetDialog = observer(({ isOpened, onClose }: ResetDialogProps) => {
  const { t } = useTranslation();
  const { isResetting } = matterBridgeStore;
  const fabricsCount: number | null = matterBridgeStore.status?.fabrics?.length ?? null;

  return (
    <Confirm
      isOpened={isOpened}
      heading={t('matter-bridge.labels.reset-heading')}
      variant="danger"
      acceptLabel={t('matter-bridge.buttons.reset-confirm')}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={isResetting}
      isOverlayCloseDisabled={isResetting}
      closeCallback={closeUnlessBusy(isResetting, onClose)}
      confirmCallback={async () => {
        if (await matterBridgeStore.resetBridge()) {
          onClose();
        }
      }}
    >
      {fabricsCount !== null && (
        <p className="matterBridge-dialogText">
          {fabricsCount > 0
            ? t('matter-bridge.labels.reset-fabrics', { count: fabricsCount })
            : t('matter-bridge.labels.reset-no-fabrics')}
        </p>
      )}
      {fabricsCount > 0 && <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-apps')}</p>}
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.reset-ids')}</p>
      <p className="matterBridge-dialogText matterBridge-dialogWarn">{t('matter-bridge.labels.reset-keeps')}</p>
      <DialogRefusal action="reset" />
    </Confirm>
  );
});
