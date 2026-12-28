import { Tag } from '@wirenboard/ui-kit';
import classNames from 'classnames';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import i18n from '@/i18n/config';
import { roleLabel, typeName } from '@/pages/integrations/device-configurator/utils';
import {
  fabricLabel, configuratorLink, deviceName, partMatterName, partReason, partName, readingText, reasonText,
} from '../../utils';
import { NamedLine, StatusLine } from '../common';
import { TruncatedName } from './truncated-name';
import type {
  ChannelProps, DeviceNameProps, PartWithFabricsProps, PartProps,
} from './types';
import './styles.css';

const partTypeName = (type: string, t: TFunction) => (i18n.exists(`configurator.types.${type}.name`)
  ? typeName(type)
  : t('matter-bridge.labels.unknown-value', { value: type }));

const TAGS = new Map<string, 'success' | 'gray'>([['on', 'success'], ['off', 'gray']]);

const DeviceLink = ({ part, matterName }: DeviceNameProps) => {
  const { t } = useTranslation();
  const name = deviceName(part.device, t);
  return (
    <TruncatedName matterName={matterName} fullName={name}>
      <Link
        to={configuratorLink(part)}
        className="matterBridge-deviceName matterBridge-deviceLink"
        title={t('matter-bridge.labels.open-device', { name })}
      >
        {matterName?.name ?? name}
      </Link>
    </TruncatedName>
  );
};

export const DeviceBand = ({ part, matterName }: DeviceNameProps) => (
  <div className="matterBridge-deviceBand">
    <DeviceLink part={part} matterName={matterName} />
    {part.device.zone && <span className="matterBridge-deviceAbout">{part.device.zone.name}</span>}
  </div>
);

export const DeviceName = ({ part, matterName }: DeviceNameProps) => {
  if (!part.device.is_first_part) {
    return null;
  }
  return (
    <>
      <DeviceLink part={part} matterName={matterName} />
      {part.device.zone && <span className="matterBridge-rowLine">{part.device.zone.name}</span>}
    </>
  );
};

export const PartName = ({ part }: PartProps) => {
  const { t } = useTranslation();
  const matterName = partMatterName(part);
  return (
    <>
      {!part.name_is_device_name && (
        <TruncatedName matterName={matterName} fullName={part.name}>
          <Link
            to={configuratorLink(part, true)}
            className={classNames('matterBridge-rowName matterBridge-partLink', {
              'matterBridge-rowNameDerived': part.name_generated,
            })}
          >
            {matterName?.name ?? partName(part, t)}
          </Link>
        </TruncatedName>
      )}
      <span className="matterBridge-rowLine">{partTypeName(part.configurator_type, t)}</span>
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

export const PartNotSubscribedBy = ({ part, fabrics }: PartWithFabricsProps) => {
  const { t } = useTranslation();
  const notSubscribedBy = part.subscription_per_fabric?.not_subscribed_fabrics ?? [];
  if (notSubscribedBy.length === 0) {
    return null;
  }
  return (
    <StatusLine status="error">
      <span className="matterBridge-lineWhat">
        {t('matter-bridge.labels.fabrics-no', {
          names: notSubscribedBy.map((index) => fabricLabel(fabrics, index, t)).join(', '),
        })}
      </span>
    </StatusLine>
  );
};
