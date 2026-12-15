import { useTranslation } from 'react-i18next';
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import {
  appLabel, bridgeWord, deviceTypesText, inPageLanguage, partName, partReason, reasonText, STATUS_OF_ANSWER,
} from '../../utils';
import {
  Details, type DetailsFactsProps, Facts, Section,
} from '../common';
import { ChannelReading } from './device-row';
import { MatterType } from './matter-type';
import type { PartDetailsProps } from './types';

export const PartDetails = ({ part, fabrics, matterTypes }: PartDetailsProps) => {
  const { t, i18n } = useTranslation();
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);
  const unknown = t('matter-bridge.labels.unknown');
  const { matter, followed_by: followed, device: { zone } } = part;

  const appRows: DetailsFactsProps['rows'] = (followed?.answers ?? []).map(({ index, answer }) => [
    appLabel(fabrics, index, t),
    bridgeWord(`matter-bridge.labels.app-says-${answer}`, answer, t),
    STATUS_OF_ANSWER[answer] ?? 'off',
  ]);

  const channelRows: DetailsFactsProps['rows'] = part.channels.map((channel) => [
    roleLabel(channel.role),
    <span className="matterBridge-detailsCommand" key={channel.role}>
      {channel.status === 'ok' ? <ChannelReading channel={channel} /> : <span>{reasonText(channel.code, t)}</span>}
      {channel.control && <span className="matterBridge-detailsNote">{channel.control}</span>}
    </span>,
    channel.status,
  ]);

  const notOfferedRows: DetailsFactsProps['rows'] = (matter?.not_offered ?? []).map(({ what, text }) => [
    inPageLanguage(what, i18n.language),
    inPageLanguage(text, i18n.language),
    'off',
  ]);

  const parentRows: DetailsFactsProps['rows'] = matter?.parent_endpoint
    ? [[label('parent'), t('matter-bridge.labels.parent-endpoint', { endpoint: matter.parent_endpoint })]]
    : [];

  return (
    <Details copyTitle={partName(part, t)}>
      <div className="matterBridge-detailsSection">
        <Facts rows={[[label('short-id'), part.short_id]]} />
      </div>

      {!part.exposed && (
        <Section title={t('matter-bridge.labels.section-not-exposed')}>
          <Facts rows={[[label('reason'), partReason(part, t) || unknown]]} />
        </Section>
      )}

      {appRows.length > 0 && (
        <Section title={t('matter-bridge.labels.section-apps')}>
          <Facts rows={appRows} />
          {followed.missed_by.length > 0 && (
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
        <Section title={t('matter-bridge.labels.section-exposed')}>
          <Facts
            rows={[
              [
                label('matter-type'),
                matterTypes && part.has_matter_type_choice
                  ? <MatterType part={part} matterTypes={matterTypes} />
                  : deviceTypesText(matter.device_types),
              ],
              [label('matter-model'), matter.model ?? unknown],
              [label('config-name'), partName(part, t)],
              [
                label('matter-zone'),
                zone ? t('matter-bridge.labels.zone-as-room', { zone: zone.name }) : t('matter-bridge.labels.none'),
              ],
              [label('power'), bridgeWord(`matter-bridge.labels.power-${matter.power ?? 'none'}`, matter.power, t)],
              ...notOfferedRows,
              [label('endpoint'), matter.endpoint ?? unknown],
              ...parentRows,
            ]}
          />
        </Section>
      )}
    </Details>
  );
};
