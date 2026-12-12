import classNames from 'classnames';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tag } from '@/components/tag';
import i18n from '@/i18n/config';
import { roleLabel, typeName } from '@/pages/integrations/device-configurator/utils';
import {
  appLabel, configuratorLink, deviceName, partMatterName, partReason, partName, readingText, reasonText,
} from '../../utils';
import { NamedLine, StatusLine } from '../common';
import { MatterNamed } from './matter-name';
import type {
  ChannelProps, DeviceNameProps, PartMissedByProps, PartProps,
} from './types';
import './styles.css';

// A type the catalog of the configurator does not have yet is a newer configurator: said by its key.
const partTypeName = (type: string, t: TFunction) => (i18n.exists(`configurator.types.${type}.name`)
  ? typeName(type)
  : t('matter-bridge.labels.unknown-value', { value: type }));

// A switch reads at a glance as a tag.
const TAGS = new Map<string, 'success' | 'gray'>([['on', 'success'], ['off', 'gray']]);

// Named as the apps get it where they get the device's name; the title says the name in full.
const DeviceLink = ({ part, matterName }: DeviceNameProps) => {
  const { t } = useTranslation();
  const name = deviceName(part.device, t);
  return (
    <MatterNamed matterName={matterName} fullName={name}>
      <Link
        to={configuratorLink(part)}
        className="matterBridge-deviceName matterBridge-deviceLink"
        title={t('matter-bridge.labels.open-device', { name })}
      >
        {matterName?.name ?? name}
      </Link>
    </MatterNamed>
  );
};

export const DeviceBand = ({ part, matterName }: DeviceNameProps) => (
  <div className="matterBridge-deviceBand">
    <DeviceLink part={part} matterName={matterName} />
    {part.device.zone && <span className="matterBridge-deviceAbout">{part.device.zone.name}</span>}
  </div>
);

export const DeviceName = ({ part, matterName }: DeviceNameProps) => {
  if (!part.device.first) {
    return null;
  }
  return (
    <>
      <DeviceLink part={part} matterName={matterName} />
      {part.device.zone && <span className="matterBridge-rowLine">{part.device.zone.name}</span>}
    </>
  );
};

// Named as the apps get it; a name the bridge made is said in the page's words.
export const PartName = ({ part }: PartProps) => {
  const { t } = useTranslation();
  const matterName = partMatterName(part);
  return (
    <>
      {!part.as_device && (
        <MatterNamed matterName={matterName} fullName={part.name}>
          <Link
            to={configuratorLink(part, true)}
            className={classNames('matterBridge-rowName matterBridge-partLink', {
              'matterBridge-rowNameDerived': part.derived,
            })}
          >
            {matterName?.name ?? partName(part, t)}
          </Link>
        </MatterNamed>
      )}
      <span className="matterBridge-rowLine">{partTypeName(part.type, t)}</span>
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
        name={t('matter-bridge.labels.not-exposed')}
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
            name={roleLabel(channel.role)}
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
