import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tag } from '@/components/tag';
import {
  appLabel, configuratorLink, deviceName, partReason, partName, readingText, reasonText, roleName,
} from '../../utils';
import { NamedLine, StatusLine } from '../common';
import type {
  ChannelProps, PartMissedByProps, PartProps,
} from './types';
import './styles.css';

// A switch reads at a glance as a tag.
const TAGS = new Map<string, 'success' | 'gray'>([['on', 'success'], ['off', 'gray']]);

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

export const DeviceBand = ({ part }: PartProps) => (
  <div className="matterBridge-deviceBand">
    <DeviceLink part={part} />
    {part.device.zone && <span className="matterBridge-deviceAbout">{part.device.zone.name}</span>}
  </div>
);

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

export const ChannelReading = ({ channel: { reading, colour } }: ChannelProps) => {
  const { t } = useTranslation();
  const tag = TAGS.get(reading.word ?? '');
  if (tag) {
    return <Tag variant={tag}>{readingText(reading, t)}</Tag>;
  }
  return (
    <span className="matterBridge-reading">
      {colour && <i className="matterBridge-swatch" style={{ background: colour }} />}
      {readingText(reading, t)}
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
            name={roleName(channel.role, t)}
            // The first channel is what the part is read by: its name is the type above.
            isNameHidden={place === 0}
            reason={channel.status === 'ok' ? undefined : reasonText(channel.code, t)}
          >
            {channel.status === 'ok' && <ChannelReading channel={channel} />}
          </NamedLine>
        </li>
      ))}
    </ul>
  );
};

export const PartMissedBy = ({ part, fabrics }: PartMissedByProps) => {
  const { t } = useTranslation();
  const missedBy = part.followed_by?.missed_by ?? [];
  if (missedBy.length === 0) {
    return null;
  }
  return (
    <StatusLine status="error">
      <span className="matterBridge-lineWhat">
        {t('matter-bridge.labels.apps-no', { names: missedBy.map((index) => appLabel(fabrics, index, t)).join(', ') })}
      </span>
    </StatusLine>
  );
};
