import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/switch';
import { Tag } from '@/components/tag';
import type {
  DeviceNameProps, ChannelProps, PartAppsProps, PartProps,
} from '../types';
import {
  appLabel, deviceName, partReason, partName, reasonText, STATUS_OF_ANSWER,
} from '../utils';
import { NamedLine, StatusLine } from './status-line';

// The readings this page has a word for. Any other is shown as the bridge formatted it.
const TRANSLATED_READINGS = new Set(['on', 'off']);

/**
 * The device as the configurator has it - its card - which leads there, its zone, and its
 * switch "give to Matter" (Р92): a device is switched as a whole, so the switch stands once,
 * by its name. Said once for a device, at its first part: the parts after it have nothing to
 * say here. In one line on a phone, where it stands over the name of the part; the switch is
 * beside the button there and not in it - a label with an input does not go into a button.
 *
 * The switch shows what the bridge holds, and is busy only while its own request is on its
 * way: with a file of switches that cannot be read, writing one is the way out.
 */
export const DeviceName = ({
  part, onOpenInConfigurator, isLine = false, isExporting = false, hasExportFailed = false, onExport,
}: DeviceNameProps) => {
  const { t } = useTranslation();
  const { device } = part;
  if (!device.first) {
    return null;
  }
  const name = deviceName(device, t);
  const button = (
    <button
      type="button"
      className={isLine ? 'matter-rowDevice matter-deviceLink' : 'matter-deviceName matter-deviceLink'}
      title={t('matter.labels.open-device', { name })}
      onClick={onOpenInConfigurator}
    >
      {isLine && device.zone ? `${name} · ${device.zone.name}` : name}
    </button>
  );
  const exportSwitch = onExport && (
    <Switch
      className="matter-exportSwitch"
      value={device.exported}
      isDisabled={isExporting}
      ariaLabel={t('matter.labels.export-switch', { name })}
      onChange={onExport}
    />
  );
  const failure = hasExportFailed && (
    <span className="matter-detailsNote matter-dialogError">{t('matter.labels.export-failed')}</span>
  );

  if (isLine) {
    return (
      <>
        <div className="matter-rowDeviceLine">
          {button}
          {exportSwitch}
        </div>
        {failure}
      </>
    );
  }
  return (
    <>
      {button}
      {device.zone && <span className="matter-rowLine">{device.zone.name}</span>}
      {exportSwitch && <div className="matter-exportLine">{exportSwitch}</div>}
      {failure}
    </>
  );
};

/**
 * A part of a device: what an app is given as one device. Its name is the one the app
 * shows, and under it what it is. The type is named by the configurator, so the names of
 * the types live in one place.
 *
 * A part called as its device (`as_device`) says no name: the name of its device stands
 * beside it. A part the bridge named after its device with a number (`derived`) says it,
 * quieter than a name a person gave: apps show that name, and the details of a fabric
 * speak of the part by it.
 */
export const PartName = ({ part }: PartProps) => {
  const { t } = useTranslation();
  const type = t(`configurator.types.${part.type}.name`, { defaultValue: part.type });
  return (
    <>
      {!part.as_device && (
        <span className={classNames('matter-rowName', { 'matter-rowNameDerived': part.derived })}>
          {partName(part, t)}
        </span>
      )}
      <span className="matter-rowLine">{type}</span>
    </>
  );
};

/** The reading of a channel: a word of the page for a switch, the text of the bridge for the rest. */
export const ChannelReading = ({ channel }: ChannelProps) => {
  const { t } = useTranslation();
  if (TRANSLATED_READINGS.has(channel.text)) {
    return <Tag variant={channel.text === 'on' ? 'success' : 'gray'}>{t(`matter.labels.state-${channel.text}`)}</Tag>;
  }
  return (
    <span className="matter-reading">
      {channel.colour && <i className="matter-swatch" style={{ background: channel.colour }} />}
      {channel.text}
    </span>
  );
};

/**
 * What of a part is passed to Matter, a line a channel: the reading of one that is
 * passed, the reason of one that is not. A part that is not given at all is one line
 * with its reason.
 */
export const PartChannels = ({ part }: PartProps) => {
  const { t } = useTranslation();

  if (!part.exposed) {
    return (
      <NamedLine
        status={part.reason_status ?? 'off'}
        name={t('matter.labels.not-passed')}
        reason={partReason(part, t)}
      />
    );
  }
  return (
    <ul className="matter-lines">
      {(part.channels ?? []).map((channel, place) => (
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

/**
 * Which apps show a part, in one line: all of them in two words, otherwise the ones
 * that gave the worst answer, by name. Every app with its own answer is in the details.
 */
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
  const everyApp = followed.of === 1 ? names : t('matter.labels.apps-all', { count: followed.of });

  return (
    <StatusLine status={STATUS_OF_ANSWER[followed.answer]}>
      <span className={followed.answer === 'no' ? 'matter-lineWhat' : undefined}>
        {followed.answer === 'yes' ? everyApp : t(`matter.labels.apps-${followed.answer}`, { names })}
      </span>
    </StatusLine>
  );
};
