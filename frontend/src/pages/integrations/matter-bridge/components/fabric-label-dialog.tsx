import { observer } from 'mobx-react-lite';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Confirm } from '@/components/confirm';
import { Input } from '@/components/input';
import { matterBridgeStore } from '@/stores/matter-bridge';
import type { FabricLabelDialogProps } from '../types';

// Matter's own limit on a fabric label: one that could never be written as a fabric label would be a
// trap the day a way to write one appears.
const FABRIC_LABEL_MAX_LENGTH = 32;

/** The label never reaches the app, and the dialog says so: UpdateFabricLabel is fabric-scoped. */
export const FabricLabelDialog = observer(({ fabric, onClose }: FabricLabelDialogProps) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  // `fabric` is a snapshot, so a poll arriving mid-edit does not seed the draft again.
  useEffect(() => {
    if (fabric) {
      // A fabric called by its vendor or by its number starts empty: that name is not a label to edit.
      setDraft(fabric.localFabricLabel ?? fabric.adminFabricLabel ?? '');
    }
  }, [fabric]);

  return (
    <Confirm
      isOpened={fabric !== null}
      heading={t('matter-bridge.labels.fabric-label-heading')}
      acceptLabel={t('common.buttons.save')}
      cancelLabel={t('matter-bridge.buttons.cancel')}
      isLoading={matterBridgeStore.labellingIndex !== null}
      closeCallback={onClose}
      confirmCallback={async () => {
        if (fabric && await matterBridgeStore.setLocalFabricLabel(fabric.index, draft)) {
          onClose();
        }
      }}
    >
      <Input
        value={draft}
        ariaLabel={t('matter-bridge.labels.fabric-label-field')}
        placeholder={t('matter-bridge.labels.fabric-label-placeholder')}
        autoFocus
        isFullWidth
        // Cut here as well as refused by the bridge: a failed save would have nothing on screen to point at.
        onChange={(value) => setDraft(String(value).slice(0, FABRIC_LABEL_MAX_LENGTH))}
      />
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.fabric-label-local')}</p>
      <p className="matterBridge-dialogText">{t('matter-bridge.labels.fabric-label-empty')}</p>
      {matterBridgeStore.hasLabelFailed && (
        <p className="matterBridge-dialogText matterBridge-dialogError">
          {t('matter-bridge.labels.fabric-label-failed')}
        </p>
      )}
    </Confirm>
  );
});
