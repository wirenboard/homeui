import { useTranslation } from 'react-i18next';
import PlusIcon from '@/assets/icons/plus.svg';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { pairingQrUrl } from '@/stores/matter-bridge';
import type { PairingWindowProps } from '../types';
import { groupManualCode } from '../utils';
import { CopyField } from './copy-field';

/**
 * The button, the code that comes after it and the way to call it off all stand where the next
 * fabric will appear, so nobody has to look for what their click did.
 */
export const PairingWindow = ({
  pairing, isEmpty, exposedCount, configuredCount, skippedCount = 0, left, isChanging, isOpening, hasFailed,
  hasExpired, isOffline, onAdd, onClose,
}: PairingWindowProps) => {
  const { t } = useTranslation();

  const failure = hasFailed && (
    <Alert variant="danger" size="small">{t('matter-bridge.labels.window-failed')}</Alert>
  );

  if (pairing) {
    return (
      <div className="matterBridge-window">
        <div className="matterBridge-newFabric">
          <span className="matterBridge-newFabricTitle">{t('matter-bridge.labels.new-fabric')}</span>
          <div className="matterBridge-waitingTrio">
            <span className="matterBridge-waiting">{t('matter-bridge.labels.window-waiting')}</span>
            <span className="matterBridge-waitingLeft">{t('matter-bridge.labels.window-left', { left })}</span>
            <Button
              variant="secondary"
              label={t('matter-bridge.buttons.close-window')}
              isLoading={isChanging}
              disabled={isChanging}
              onClick={onClose}
            />
          </div>
        </div>

        <div className="matterBridge-pairing">
          <div className="matterBridge-qr">
            <img
              className="matterBridge-qrImage"
              src={pairingQrUrl(pairing.qr_version)}
              alt={t('matter-bridge.labels.qr-alt')}
            />
          </div>

          <div className="matterBridge-pairingBody">
            <ol className="matterBridge-steps">
              <li>{t('matter-bridge.labels.step-add')}</li>
              <li>{t('matter-bridge.labels.step-scan')}</li>
            </ol>

            <CopyField
              label={t('matter-bridge.labels.manual-code')}
              text={groupManualCode(pairing.manual_code)}
              value={pairing.manual_code}
            />
          </div>
        </div>
        {failure}
      </div>
    );
  }

  // The reasons the button will not help win: a person told only what a fabric is would press it and learn nothing.
  let note = isEmpty
    ? t('matter-bridge.labels.window-closed', { count: exposedCount })
    : t('matter-bridge.labels.window-closed-paired');
  if (hasExpired) {
    note = t('matter-bridge.labels.window-expired');
  }
  if (isOffline) {
    note = t('matter-bridge.labels.window-offline');
  }
  if (isOpening) {
    note = t('matter-bridge.labels.window-opening');
  }
  let nothingToGive = null;
  if (isEmpty && exposedCount === 0 && !hasExpired && !isOffline) {
    nothingToGive = t('matter-bridge.labels.window-none-passed');
    if (configuredCount === 0) {
      nothingToGive = t(
        skippedCount > 0 ? 'matter-bridge.labels.window-none-read' : 'matter-bridge.labels.window-no-devices',
      );
    }
  }

  return (
    <div className="matterBridge-window">
      {/* Set like the headings of the columns: in the type of a fabric's name it read as one more fabric. */}
      <div className="matterBridge-newFabric">
        <span className="matterBridge-newFabricText">
          <span className="matterBridge-newFabricTitle">
            {t(isEmpty ? 'matter-bridge.labels.fabrics-empty' : 'matter-bridge.labels.new-fabric')}
          </span>
          <span className="matterBridge-newFabricNote">{note}</span>
          {nothingToGive && <span className="matterBridge-newFabricNote">{nothingToGive}</span>}
        </span>
        <Button
          variant="primary"
          icon={<PlusIcon />}
          label={t('matter-bridge.buttons.open-window')}
          isLoading={isChanging}
          disabled={isChanging || isOffline}
          onClick={onAdd}
        />
      </div>
      {failure}
    </div>
  );
};
