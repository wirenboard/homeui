import { useTranslation } from 'react-i18next';
import PlusIcon from '@/assets/icons/plus.svg';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { pairingQrUrl } from '@/stores/matter';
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
    <Alert variant="danger" size="small">{t('matter.labels.window-failed')}</Alert>
  );

  if (pairing) {
    return (
      <div className="matter-window">
        <div className="matter-newFabric">
          <span className="matter-newFabricTitle">{t('matter.labels.new-fabric')}</span>
          <div className="matter-waitingTrio">
            <span className="matter-waiting">{t('matter.labels.window-waiting')}</span>
            <span className="matter-waitingLeft">{t('matter.labels.window-left', { left })}</span>
            <Button
              variant="secondary"
              label={t('matter.buttons.close-window')}
              isLoading={isChanging}
              disabled={isChanging}
              onClick={onClose}
            />
          </div>
        </div>

        <div className="matter-pairing">
          <div className="matter-qr">
            <img
              className="matter-qrImage"
              src={pairingQrUrl(pairing.qr_version)}
              alt={t('matter.labels.qr-alt')}
            />
          </div>

          <div className="matter-pairingBody">
            <ol className="matter-steps">
              <li>{t('matter.labels.step-add')}</li>
              <li>{t('matter.labels.step-scan')}</li>
            </ol>

            <CopyField
              label={t('matter.labels.manual-code')}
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
    ? t('matter.labels.window-closed', { count: exposedCount })
    : t('matter.labels.window-closed-paired');
  if (hasExpired) {
    note = t('matter.labels.window-expired');
  }
  if (isOffline) {
    note = t('matter.labels.window-offline');
  }
  if (isOpening) {
    note = t('matter.labels.window-opening');
  }
  let nothingToGive = null;
  if (isEmpty && exposedCount === 0 && !hasExpired && !isOffline) {
    nothingToGive = t('matter.labels.window-none-passed');
    if (configuredCount === 0) {
      nothingToGive = t(skippedCount > 0 ? 'matter.labels.window-none-read' : 'matter.labels.window-no-devices');
    }
  }

  return (
    <div className="matter-window">
      {/* Set like the headings of the columns: in the type of a fabric's name it read as one more fabric. */}
      <div className="matter-newFabric">
        <span className="matter-newFabricText">
          <span className="matter-newFabricTitle">
            {t(isEmpty ? 'matter.labels.fabrics-empty' : 'matter.labels.new-fabric')}
          </span>
          <span className="matter-newFabricNote">{note}</span>
          {nothingToGive && <span className="matter-newFabricNote">{nothingToGive}</span>}
        </span>
        <Button
          variant="primary"
          icon={<PlusIcon />}
          label={t('matter.buttons.open-window')}
          isLoading={isChanging}
          disabled={isChanging || isOffline}
          onClick={onAdd}
        />
      </div>
      {failure}
    </div>
  );
};
