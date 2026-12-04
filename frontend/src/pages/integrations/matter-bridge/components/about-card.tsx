import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { useTimes } from '../hooks';
import type { AboutCardProps } from '../types';

/**
 * What the bridge did not say is "unknown" and the line stays, so the card looks one way on any
 * bridge. The reset stands in the line of the date of the node: making the node anew is what it does.
 */
export const AboutCard = ({
  about, version, isBusy, onReset,
}: AboutCardProps) => {
  const { t } = useTranslation();
  const times = useTimes(Date.now());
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
              onClick={onReset}
            />
          </dd>
        </div>
      </dl>
    </Card>
  );
};
