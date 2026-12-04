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
    <Card className="matter-card" heading={t('matter.labels.about')}>
      <dl>
        {lines.map(([key, value]) => (
          <div key={key} className="matter-aboutLine">
            <dt>{t(`matter.labels.${key}`)}</dt>
            <dd>{value || t('matter.labels.unknown')}</dd>
          </div>
        ))}
        <div className="matter-aboutLine matter-aboutNode">
          <dt>{t('matter.labels.node-created')}</dt>
          <dd className="matter-setting">
            <div className="matter-settingText">
              <span>
                {about?.identity_since ? times.minute(about.identity_since) : t('matter.labels.unknown')}
              </span>
              <p className="matter-settingHint">{t('matter.labels.reset-hint')}</p>
            </div>
            <Button
              size="small"
              variant="danger"
              label={t('matter.buttons.reset')}
              disabled={isBusy}
              onClick={onReset}
            />
          </dd>
        </div>
      </dl>
    </Card>
  );
};
