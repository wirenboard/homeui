import { useTranslation } from 'react-i18next';
import {
  appLabel, deviceTypeText, inPageLanguage, partName, partReason, reasonText, STATUS_OF_ANSWER,
} from '../../utils';
import {
  Details, type DetailsFactsProps, Facts, Section,
} from '../common';
import { ChannelReading } from './device-row';
import type { PartDetailsProps } from './types';

export const PartDetails = ({ part, fabrics }: PartDetailsProps) => {
  const { t, i18n } = useTranslation();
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

  // What the apps do not get of the part, said by the bridge: grey, there is nothing to fix.
  const notGivenRows: DetailsFactsProps['rows'] = (matter?.not_given ?? []).map(({ what, why }) => [
    inPageLanguage(what, i18n.language),
    t('matter-bridge.labels.not-given', { why: inPageLanguage(why, i18n.language) }),
    'off',
  ]);

  // A part of a compound device: the endpoint of the device it stands under, which an app knows the device by.
  const compoundRows: DetailsFactsProps['rows'] = matter?.device_endpoint
    ? [[label('compound'), t('matter-bridge.labels.compound-endpoint', { endpoint: matter.device_endpoint })]]
    : [];

  return (
    <Details title={partName(part, t)}>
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
              // TODO: a button "Change" beside the type and the forms the bridge offers, once it offers them again.
              [label('matter-type'), deviceTypeText(matter.form.device_type)],
              [label('matter-model'), matter.model ?? unknown],
              [label('matter-name'), part.name],
              [
                label('matter-zone'),
                zone ? t('matter-bridge.labels.zone-as-room', { zone: zone.name }) : t('matter-bridge.labels.none'),
              ],
              [label('power'), t(`matter-bridge.labels.power-${matter.power ?? 'none'}`)],
              ...notGivenRows,
              [label('endpoint'), matter.endpoint ?? unknown],
              ...compoundRows,
            ]}
          />
        </Section>
      )}
    </Details>
  );
};
