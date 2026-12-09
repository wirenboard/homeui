import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tag } from '@/components/tag';
import {
  appLabel, configuratorLink, deviceName, partReason, partName, reasonText, STATUS_OF_ANSWER,
} from '../../utils';
import { NamedLine, StatusLine } from '../common';
import type {
  ChannelProps, PartSeenByProps, PartProps,
} from './types';
import './styles.css';

const TRANSLATED_READINGS = new Set(['on', 'off']);

const DeviceLink = ({ part }: PartProps) => {
  const { t } = useTranslation();
  const name = deviceName(part.device, t);
  return (
    <Link
      to={configuratorLink(part)}
      className="matterBridge-deviceName matterBridge-deviceLink"
      title={t('matter-bridge.labels.open-device', { name })}
    >
      {name}
    </Link>
  );
};

/** On a phone: the device on a band over its parts, its zone at the right. */
export const DeviceBand = ({ part }: PartProps) => (
  <div className="matterBridge-deviceBand">
    <DeviceLink part={part} />
    {part.device.zone && <span className="matterBridge-deviceAbout">{part.device.zone.name}</span>}
  </div>
);

/** In the table: the device in its own column, said once, at the first part. */
export const DeviceName = ({ part }: PartProps) => {
  if (!part.device.first) {
    return null;
  }
  return (
    <>
      <DeviceLink part={part} />
      {part.device.zone && <span className="matterBridge-rowLine">{part.device.zone.name}</span>}
    </>
  );
};

export const PartName = ({ part }: PartProps) => {
  const { t } = useTranslation();
  const type = t(`configurator.types.${part.type}.name`, { defaultValue: part.type });
  return (
    <>
      {!part.as_device && (
        <Link
          to={configuratorLink(part, true)}
          className={classNames('matterBridge-rowName matterBridge-partLink', {
            'matterBridge-rowNameDerived': part.derived,
          })}
        >
          {partName(part, t)}
        </Link>
      )}
      <span className="matterBridge-rowLine">{type}</span>
    </>
  );
};

export const ChannelReading = ({ channel }: ChannelProps) => {
  const { t } = useTranslation();
  if (TRANSLATED_READINGS.has(channel.text)) {
    return (
      <Tag variant={channel.text === 'on' ? 'success' : 'gray'}>{t(`matter-bridge.labels.state-${channel.text}`)}</Tag>
    );
  }
  return (
    <span className="matterBridge-reading">
      {channel.colour && <i className="matterBridge-swatch" style={{ background: channel.colour }} />}
      {channel.text}
    </span>
  );
};

export const PartChannels = ({ part }: PartProps) => {
  const { t } = useTranslation();

  if (!part.exposed) {
    return (
      <NamedLine
        status={part.reason_status ?? 'off'}
        name={t('matter-bridge.labels.not-passed')}
        reason={partReason(part, t)}
      />
    );
  }
  return (
    <ul className="matterBridge-lines">
      {part.channels.map((channel, place) => (
        <li key={channel.role}>
          <NamedLine
            status={channel.status}
            name={t(`configurator.roles.${channel.role}`, { defaultValue: channel.role })}
            // The first channel is what the part is read by: its name is the type above.
            isFirst={place === 0}
            reason={channel.status === 'ok' ? undefined : reasonText(channel.code, t)}
          >
            <ChannelReading channel={channel} />
          </NamedLine>
        </li>
      ))}
    </ul>
  );
};

export const PartSeenBy = ({ part, fabrics, isLabeled = false }: PartSeenByProps) => {
  const { t } = useTranslation();
  const followed = part.followed_by;
  if (!followed || followed.of === 0) {
    return null;
  }
  const names = followed.answers
    .filter((app) => app.answer === followed.answer)
    .map((app) => appLabel(fabrics, app.index, t))
    .join(', ');
  // A single app is named: its name says more than "all 1".
  const everyApp = followed.of === 1 ? names : t('matter-bridge.labels.apps-all', { count: followed.of });

  return (
    <StatusLine status={STATUS_OF_ANSWER[followed.answer]}>
      {isLabeled && <span className="matterBridge-lineName">{t('matter-bridge.labels.column-apps')}</span>}
      <span className={followed.answer === 'no' ? 'matterBridge-lineWhat' : undefined}>
        {followed.answer === 'yes' ? everyApp : t(`matter-bridge.labels.apps-${followed.answer}`, { names })}
      </span>
    </StatusLine>
  );
};
