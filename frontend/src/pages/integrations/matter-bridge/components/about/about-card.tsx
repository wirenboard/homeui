import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { useTimes } from '../../hooks';
import { NewCodeDialog } from './new-code-dialog';
import { ResetDialog } from './reset-dialog';
import type { AboutCardProps } from './types';
import '../common/styles.css';
import './styles.css';

// The code is changed here, beside the reset: both are rare and change the bridge, and neither is part of adding a fabric.
export const AboutCard = ({
  about, version, isBusy, canChangeCode = false,
}: AboutCardProps) => {
  const { t } = useTranslation();
  const times = useTimes(Date.now());
  const [isResetDialogOpened, setResetDialogOpened] = useState(false);
  const [isCodeDialogOpened, setCodeDialogOpened] = useState(false);
  const lines: [string, string | null | undefined][] = [
    ['about-name', about?.name],
    ['about-version', version],
    ['about-matter', about?.matter_version],
  ];

  return (
    <Card className="matterBridge-card" heading={t('matter-bridge.labels.about')}>
      <dl>
        {lines.map(([key, value]) => (
          <div key={key} className="matterBridge-aboutLine">
            <dt>{t(`matter-bridge.labels.${key}`)}</dt>
            <dd>{value || t('matter-bridge.labels.unknown')}</dd>
          </div>
        ))}
        {canChangeCode && (
          <div className="matterBridge-aboutLine matterBridge-aboutNode">
            <dt>{t('matter-bridge.labels.pairing-code')}</dt>
            <dd className="matterBridge-setting">
              <div className="matterBridge-settingText">
                <p className="matterBridge-settingHint">{t('matter-bridge.labels.pairing-code-hint')}</p>
              </div>
              <Button
                size="small"
                variant="secondary"
                label={t('matter-bridge.buttons.new-code')}
                disabled={isBusy}
                onClick={() => setCodeDialogOpened(true)}
              />
            </dd>
          </div>
        )}
        <div className="matterBridge-aboutLine matterBridge-aboutNode">
          <dt>{t('matter-bridge.labels.node-created')}</dt>
          <dd className="matterBridge-setting">
            <div className="matterBridge-settingText">
              <span>
                {about?.identity_since ? times.minute(about.identity_since) : t('matter-bridge.labels.unknown')}
              </span>
              <p className="matterBridge-settingHint">{t('matter-bridge.labels.reset-hint')}</p>
            </div>
            <Button
              size="small"
              variant="danger"
              label={t('matter-bridge.buttons.reset')}
              disabled={isBusy}
              onClick={() => setResetDialogOpened(true)}
            />
          </dd>
        </div>
      </dl>

      <NewCodeDialog isOpened={isCodeDialogOpened} onClose={() => setCodeDialogOpened(false)} />
      <ResetDialog isOpened={isResetDialogOpened} onClose={() => setResetDialogOpened(false)} />
    </Card>
  );
};
