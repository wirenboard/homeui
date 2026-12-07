import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tag } from '@/components/tag';
import {
  appLabel, configuratorLink, deviceName, partReason, partName, reasonText, STATUS_OF_ANSWER,
} from '../../utils';
import { NamedLine, StatusLine } from '../common';
import type {
  ChannelProps, DeviceNameProps, PartAppsProps, PartProps,
} from './types';
import './styles.css';

const TRANSLATED_READINGS = new Set(['on', 'off']);

export const DeviceName = ({ part, isLine = false }: DeviceNameProps) => {
  const { t } = useTranslation();
  const { device } = part;
  // Said once, at the first part.
  if (!device.first) {
    return null;
  }
  const name = deviceName(device, t);
  const button = (
    <Link
      to={configuratorLink(part)}
      className={isLine
        ? 'matterBridge-rowDevice matterBridge-deviceLink'
        : 'matterBridge-deviceName matterBridge-deviceLink'}
      title={t('matter-bridge.labels.open-device', { name })}
    >
      {isLine && device.zone ? `${name} · ${device.zone.name}` : name}
    </Link>
  );
  if (isLine) {
    return <div className="matterBridge-rowDeviceLine">{button}</div>;
  }
  return (
    <>
      {button}
      {device.zone && <span className="matterBridge-rowLine">{device.zone.name}</span>}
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

export const PartApps = ({ part, fabrics }: PartAppsProps) => {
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
      <span className={followed.answer === 'no' ? 'matterBridge-lineWhat' : undefined}>
        {followed.answer === 'yes' ? everyApp : t(`matter-bridge.labels.apps-${followed.answer}`, { names })}
      </span>
    </StatusLine>
  );
};
