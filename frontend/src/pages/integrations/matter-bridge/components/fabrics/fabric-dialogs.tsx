import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { MatterBridgeAdviceActionKind, matterBridgeStore } from '@/stores/matter-bridge';
import { fabricDisplayLabel, inPageLanguage } from '../../utils';
import { DialogError } from '../common';
import type { AdviceAction, AdviceDialogProps, UnpairDialogProps } from './types';

const ADVICE_ACTIONS: Record<MatterBridgeAdviceActionKind, AdviceAction> = {
  // A window that failed to open is said at its button, not here.
  [MatterBridgeAdviceActionKind.Reconnect]: {
    run: (fabric) => matterBridgeStore.reconnect(fabric.index),
    hasFailedHere: () => matterBridgeStore.hasUnpairFailed,
    failureKey: 'matter-bridge.labels.unpair-failed',
  },
};

// The kind comes from the bridge: own keys only, or "constructor" would find a function of Object.
export const adviceActionOf = (kind: string): AdviceAction | undefined => (
  Object.hasOwn(ADVICE_ACTIONS, kind) ? ADVICE_ACTIONS[kind as MatterBridgeAdviceActionKind] : undefined
);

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

export const AdviceDialog = observer(({ adviceToConfirm, onClose }: AdviceDialogProps) => {
  const { t, i18n } = useTranslation();
  // Busy with its own action only: a window opened from "Add a fabric" meanwhile is not this dialog's.
  const [isRunning, setRunning] = useState(false);
  const action = adviceToConfirm ? adviceActionOf(adviceToConfirm.advice.action.kind) : undefined;
  const label = adviceToConfirm ? inPageLanguage(adviceToConfirm.advice.action.label, i18n.language) : '';

  return (
    <Confirm
      isOpened={adviceToConfirm !== null}
      heading={label}
      acceptLabel={label}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={isRunning}
      isOverlayCloseDisabled={isRunning}
      closeCallback={() => {
        if (isRunning) {
          return;
        }
        onClose();
        matterBridgeStore.forgetDialogFailures();
      }}
      confirmCallback={async () => {
        if (!adviceToConfirm || !action) {
          return;
        }
        setRunning(true);
        const isDone = await action.run(adviceToConfirm.fabric);
        setRunning(false);
        if (isDone || !action.hasFailedHere()) {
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
      {action?.hasFailedHere() && <DialogError>{t(action.failureKey)}</DialogError>}
    </Confirm>
  );
});
