import { useTranslation } from 'react-i18next';
import PlusIcon from '@/assets/icons/plus.svg';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { pairingQrUrl } from '@/stores/matter-bridge';
import { useSecondTicks } from '../../hooks';
import { groupManualCode, timeLeft } from '../../utils';
import { CopyField } from './copy-field';
import type { CountdownProps, PairingWindowProps } from './types';
import './styles.css';

const Countdown = ({ closesAt, clockOffset }: CountdownProps) => {
  const { t } = useTranslation();
  useSecondTicks();
  return <>{t('matter-bridge.labels.window-left', { left: timeLeft(closesAt, Date.now() + clockOffset) })}</>;
};

export const PairingWindow = ({
  pairing, hasNoFabrics, exposedCount, configuredCount, skippedCount = 0, clockOffset, openerName = null,
  hasMatterTypeChoice = false,
  isAskingBridge, isOpening, refusal = null, hasExpired, isBridgeOffline, onAdd, onClose,
}: PairingWindowProps) => {
  const { t } = useTranslation();

  const failure = refusal && <Alert variant="danger" size="small">{refusal}</Alert>;

  if (pairing) {
    const byFabric = pairing.opened_by === 'fabric';
    let waiting = t('matter-bridge.labels.window-waiting');
    if (byFabric && !pairing.manual_code) {
      waiting = openerName
        ? t('matter-bridge.labels.window-app-code', { app: openerName })
        : t('matter-bridge.labels.window-app-code-unknown');
    }
    return (
      <div className="matterBridge-window">
        <div className="matterBridge-newFabric">
          <span className="matterBridge-newFabricTitle">{t('matter-bridge.labels.new-fabric')}</span>
          <div className="matterBridge-waitingTrio">
            <span className="matterBridge-waiting">{waiting}</span>
            <span className="matterBridge-waitingLeft">
              {pairing.closes_at === null
                ? t('matter-bridge.labels.window-app-time')
                : <Countdown closesAt={pairing.closes_at} clockOffset={clockOffset} />}
            </span>
            <Button
              variant="secondary"
              label={t('matter-bridge.buttons.close-window')}
              isLoading={isAskingBridge}
              disabled={isAskingBridge}
              onClick={onClose}
            />
          </div>
        </div>

        {pairing.manual_code && pairing.qr_version && (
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
                shownText={groupManualCode(pairing.manual_code)}
                copiedValue={pairing.manual_code}
              />
            </div>
          </div>
        )}
        {failure}
      </div>
    );
  }

  let note = hasNoFabrics
    ? t('matter-bridge.labels.window-closed', { count: exposedCount })
    : t('matter-bridge.labels.window-closed-paired');
  if (hasExpired) {
    note = t('matter-bridge.labels.window-expired');
  }
  if (isBridgeOffline) {
    note = t('matter-bridge.labels.window-offline');
  }
  if (isOpening) {
    note = t('matter-bridge.labels.window-opening');
  }
  let nothingExposedNote: string | null = null;
  if (hasNoFabrics && exposedCount === 0 && !hasExpired && !isBridgeOffline) {
    nothingExposedNote = t('matter-bridge.labels.window-none-exposed');
    if (configuredCount === 0) {
      nothingExposedNote = t(
        skippedCount > 0 ? 'matter-bridge.labels.window-none-read' : 'matter-bridge.labels.window-no-devices',
      );
    }
  }

  return (
    <div className="matterBridge-window">
      <div className="matterBridge-newFabric">
        <span className="matterBridge-newFabricText">
          <span className="matterBridge-newFabricTitle">
            {t(hasNoFabrics ? 'matter-bridge.labels.fabrics-empty' : 'matter-bridge.labels.new-fabric')}
          </span>
          <span className="matterBridge-newFabricNote">{note}</span>
          {nothingExposedNote && <span className="matterBridge-newFabricNote">{nothingExposedNote}</span>}
          {hasNoFabrics && hasMatterTypeChoice && !nothingExposedNote && (
            <span className="matterBridge-newFabricNote">{t('matter-bridge.labels.window-matter-type')}</span>
          )}
        </span>
        <Button
          variant="primary"
          icon={<PlusIcon />}
          label={t('matter-bridge.buttons.open-window')}
          isLoading={isAskingBridge}
          disabled={isAskingBridge || isBridgeOffline}
          onClick={onAdd}
        />
      </div>
      {failure}
    </div>
  );
};
