import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { MatterBridgeAdviceActionKind, matterBridgeStore } from '@/stores/matter-bridge';
import { fabricDisplayLabel, inPageLanguage } from '../../utils';
import { DialogError } from '../common';
import type { AdviceAction, AdviceDialogProps, UnpairDialogProps } from './types';

const ADVICE_ACTIONS: Record<MatterBridgeAdviceActionKind, AdviceAction> = {
  // Busy through the reopening too; a window that failed to open is said at its button, not here.
  [MatterBridgeAdviceActionKind.Reconnect]: {
    run: (fabric) => matterBridgeStore.reconnect(fabric.index),
    isBusy: () => matterBridgeStore.unpairingIndex !== null || matterBridgeStore.isOpeningWindow,
    hasFailedHere: () => matterBridgeStore.hasUnpairFailed,
    failure: 'matter-bridge.labels.unpair-failed',
  },
};

/** An action of a newer bridge has no entry: its advice is words only. */
export const adviceActionOf = (kind: string): AdviceAction | undefined => (
  (ADVICE_ACTIONS as Record<string, AdviceAction>)[kind]
);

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

export const AdviceDialog = observer(({ adviceToConfirm, onClose }: AdviceDialogProps) => {
  const { t, i18n } = useTranslation();
  const action = adviceToConfirm ? adviceActionOf(adviceToConfirm.advice.action.kind) : undefined;
  const isBusy = action?.isBusy() ?? false;
  const label = adviceToConfirm ? inPageLanguage(adviceToConfirm.advice.action.label, i18n.language) : '';

  return (
    <Confirm
      isOpened={adviceToConfirm !== null}
      heading={label}
      acceptLabel={label}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={isBusy}
      isOverlayCloseDisabled={isBusy}
      closeCallback={() => {
        if (isBusy) {
          return;
        }
        onClose();
        matterBridgeStore.forgetDialogFailures();
      }}
      confirmCallback={async () => {
        if (!adviceToConfirm || !action) {
          return;
        }
        if (await action.run(adviceToConfirm.fabric) || !action.hasFailedHere()) {
          onClose();
        }
      }}
    >
      <p className="matterBridge-dialogText">
        {t('matter-bridge.labels.advice-fabric', {
          label: adviceToConfirm ? fabricDisplayLabel(adviceToConfirm.fabric, t) : '',
        })}
      </p>
      <p className="matterBridge-dialogText">
        {adviceToConfirm ? inPageLanguage(adviceToConfirm.advice.action.confirm, i18n.language) : ''}
      </p>
      {action?.hasFailedHere() && <DialogError>{t(action.failure)}</DialogError>}
    </Confirm>
  );
});
