import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { matterBridgeStore } from '@/stores/matter-bridge';
import { refusalText } from '../../utils';
import type { DialogRefusalProps } from './types';
import './styles.css';

export const DialogRefusal = observer(({ action }: DialogRefusalProps) => {
  const { t } = useTranslation();
  useEffect(() => {
    matterBridgeStore.forgetDialogFailures();
  }, []);
  const refusal = matterBridgeStore.refused[action];
  if (!refusal) {
    return null;
  }
  return (
    <p className="matterBridge-dialogText matterBridge-dialogError">
      {refusalText(action, refusal, matterBridgeStore.status, t)}
    </p>
  );
});
