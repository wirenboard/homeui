import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import type { DetailsFactsProps, PartDetailsProps } from '../types';
import {
  appLabel, partReason, partName, reasonText, STATUS_OF_ANSWER,
} from '../utils';
import { Details, Facts, Section } from './details';
import { ChannelReading } from './device-row';

export const PartDetails = ({ part, fabrics, onOpenInConfigurator }: PartDetailsProps) => {
  const { t } = useTranslation();
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);
  const unknown = t('matter-bridge.labels.unknown');
  const { matter, followed_by: followed, device: { zone } } = part;

  const appRows: DetailsFactsProps['rows'] = (followed?.answers ?? []).map(({ index, answer }) => [
    appLabel(fabrics, index, t),
    t(`matter-bridge.labels.app-says-${answer}`),
    STATUS_OF_ANSWER[answer],
  ]);

  const channelRows: DetailsFactsProps['rows'] = part.channels.map((channel) => [
    t(`configurator.roles.${channel.role}`, { defaultValue: channel.role }),
    <span className="matterBridge-detailsCommand" key={channel.role}>
      {channel.status === 'ok' ? <ChannelReading channel={channel} /> : <span>{reasonText(channel.code, t)}</span>}
      {channel.control && <span className="matterBridge-detailsNote">{channel.control}</span>}
    </span>,
    channel.status,
  ]);

  return (
    <Details
      title={partName(part, t)}
      footer={(
        <Button
          size="small"
          variant="secondary"
          label={t('matter-bridge.buttons.open-configurator')}
          onClick={onOpenInConfigurator}
        />
      )}
    >
      {/* By the short id the journal of the bridge speaks of the part. */}
      <div className="matterBridge-detailsSection">
        <Facts rows={[[label('short-id'), part.short_id]]} />
      </div>

      {!part.exposed && (
        <Section title={t('matter-bridge.labels.section-not-passed')}>
          <Facts rows={[[label('reason'), partReason(part, t) || unknown]]} />
        </Section>
      )}

      {appRows.length > 0 && (
        <Section title={t('matter-bridge.labels.section-apps')}>
          <Facts rows={appRows} />
          {followed.answer === 'no' && (
            <div className="matterBridge-detailsAdvice">
              <span>{t('matter-bridge.labels.app-no-advice')}</span>
              <ul>
                <li>{t('matter-bridge.labels.app-no-added-later')}</li>
                <li>{t('matter-bridge.labels.app-no-type')}</li>
              </ul>
            </div>
          )}
        </Section>
      )}

      {channelRows.length > 0 && (
        <Section title={t('matter-bridge.labels.section-channels')}>
          <Facts rows={channelRows} />
        </Section>
      )}

      {matter && (
        <Section title={t('matter-bridge.labels.section-given')}>
          <Facts
            rows={[
              [label('matter-type'), matter.type],
              [label('matter-name'), part.name],
              [
                label('matter-zone'),
                zone ? t('matter-bridge.labels.zone-as-room', { zone: zone.name }) : t('matter-bridge.labels.none'),
              ],
              [label('power'), t(`matter-bridge.labels.power-${matter.power ?? 'none'}`)],
              [label('endpoint'), matter.endpoint ?? unknown],
            ]}
          />
        </Section>
      )}
    </Details>
  );
};
