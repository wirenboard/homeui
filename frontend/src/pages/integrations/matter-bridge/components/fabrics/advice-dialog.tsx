import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { MatterBridgeAdviceActionKind, matterBridgeStore } from '@/stores/matter-bridge';
import { fabricDisplayLabel, inPageLanguage } from '../../utils';
import { DialogError } from '../common';
import { isKnownAdviceAction } from './advice-actions';
import type { AdviceAction, AdviceDialogProps } from './types';

const ADVICE_ACTIONS: Record<MatterBridgeAdviceActionKind, AdviceAction> = {
  // A window that failed to open is said at its button, not here.
  [MatterBridgeAdviceActionKind.Reconnect]: {
    run: (fabric) => matterBridgeStore.reconnect(fabric.index),
    hasFailedHere: () => matterBridgeStore.hasUnpairFailed,
    failureKey: 'matter-bridge.labels.unpair-failed',
  },
};

export const AdviceDialog = observer(({ adviceToConfirm, onClose }: AdviceDialogProps) => {
  const { t, i18n } = useTranslation();
  // Busy with its own action only: a window opened from "Add a fabric" meanwhile is not this dialog's.
  const [isRunning, setRunning] = useState(false);
  const kind = adviceToConfirm?.advice.action.kind;
  const action = isKnownAdviceAction(kind) ? ADVICE_ACTIONS[kind] : undefined;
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
        // A dialog left busy could not be closed at all: Cancel, Escape and a press outside wait for it.
        const isDone = await action.run(adviceToConfirm.fabric).finally(() => setRunning(false));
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
