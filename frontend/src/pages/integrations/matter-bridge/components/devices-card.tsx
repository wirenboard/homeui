import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Link } from 'react-router-dom';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Card } from '@/components/card';
import { Table, TableCell, TableRow } from '@/components/table';
import type { MatterPart, MatterPartKey } from '@/stores/matter';
import { useOpened } from '../hooks';
import type { DevicesCardProps } from '../types';
import { partName } from '../utils';
import { DetailsToggle } from './details';
import {
  DeviceName, PartApps, PartChannels, PartName,
} from './device-row';
import { PartDetails } from './part-details';

/**
 * The devices of the configurator and what became of each in Matter. A device there is a
 * card, and what Matter is given as a device is a part of it: so a row is a part, and its
 * device is named once, in a column of its own, beside the first of its parts. The bridge
 * puts the parts of a device together and says where each stands (`device`).
 *
 * Two names, two columns: the device leads to its card in the configurator and carries its
 * switch "give to Matter", which the configurator throws as well (Р92); the part is what an
 * app shows. Then the two questions people bring here - what of it is passed and
 * which apps show it; the column of the apps is there only when there is an app. On a
 * phone the device is a line over the name of its first part. The button of a row opens
 * the details of its part.
 */
export const DevicesCard = ({
  parts, onOpenInConfigurator, fabrics = [], isUnread = false, exportingDids, failedExportDid = null, onExport,
}: DevicesCardProps) => {
  const { t } = useTranslation();
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [isOpened, toggle] = useOpened<MatterPartKey>();
  const hasApps = fabrics.length > 0;

  const toggleOf = (part: MatterPart) => (
    <DetailsToggle
      isOpened={isOpened(part.key)}
      label={t('matter.buttons.part-details', { name: partName(part, t) })}
      onToggle={() => toggle(part.key)}
    />
  );

  // No line between the parts of one device: they read as one.
  const rowClass = (part: MatterPart) => (
    classNames({ 'matter-rowOff': !part.exposed, 'matter-rowInDevice': !part.device.last })
  );

  // The name of a device, with its switch "give to Matter" when the page can throw it.
  const deviceOf = (part: MatterPart, isLine = false) => (
    <DeviceName
      part={part}
      isLine={isLine}
      isExporting={exportingDids?.has(part.device.did)}
      hasExportFailed={failedExportDid === part.device.did}
      onExport={onExport && ((enabled) => onExport(part.device.did, enabled))}
      onOpenInConfigurator={() => onOpenInConfigurator(part)}
    />
  );

  const detailsOf = (part: MatterPart) => (
    <PartDetails part={part} fabrics={fabrics} onOpenInConfigurator={() => onOpenInConfigurator(part)} />
  );

  // Why the list is empty: the config is not read, what it picks could not be read, or it picks nothing.
  let emptyText = t('matter.labels.devices-empty');
  if (parts.skipped > 0) {
    emptyText = t('matter.labels.devices-none-read');
  }
  if (isUnread) {
    emptyText = t('matter.labels.devices-unread');
  }

  const partRows = (
    <ul className="matter-rows">
      {parts.list.map((part) => (
        <li className={classNames('matter-row', 'matter-rowWithDetails', rowClass(part))} key={part.key}>
          <div className="matter-rowMain">
            {deviceOf(part, true)}
            <PartName part={part} />
            <div className="matter-rowBlock"><PartChannels part={part} /></div>
            <div className="matter-rowBlock"><PartApps part={part} fabrics={fabrics} /></div>
          </div>
          <div className="matter-rowAction">{toggleOf(part)}</div>
          {isOpened(part.key) && detailsOf(part)}
        </li>
      ))}
    </ul>
  );

  return (
    <Card className="matter-card matter-devices" heading={t('matter.labels.devices')}>
      {parts.list.length === 0 && (
        <p className="matter-empty">{emptyText}</p>
      )}
      {parts.list.length > 0 && isMobile && partRows}
      {parts.list.length > 0 && !isMobile && (
        <Table isFullWidth>
          <TableRow isHeading>
            <TableCell width="20%">{t('matter.labels.column-name')}</TableCell>
            <TableCell width="20%">{t('matter.labels.column-part')}</TableCell>
            <TableCell className="matter-linesCell">{t('matter.labels.column-passed')}</TableCell>
            {hasApps && (
              <TableCell className="matter-linesCell" width="22%">{t('matter.labels.column-apps')}</TableCell>
            )}
            <TableCell>
              <span className="matter-srOnly">{t('matter.labels.column-actions')}</span>
            </TableCell>
          </TableRow>

          {parts.list.flatMap((part) => [
            <TableRow key={part.key} className={rowClass(part)}>
              <TableCell className="matter-deviceCell" verticalAlign="top">
                {deviceOf(part)}
              </TableCell>
              <TableCell verticalAlign="top"><PartName part={part} /></TableCell>
              <TableCell className="matter-linesCell" verticalAlign="top">
                <PartChannels part={part} />
              </TableCell>
              {hasApps && (
                <TableCell className="matter-linesCell" verticalAlign="top">
                  <PartApps part={part} fabrics={fabrics} />
                </TableCell>
              )}
              <TableCell verticalAlign="top">{toggleOf(part)}</TableCell>
            </TableRow>,
            isOpened(part.key) && (
              <TableRow key={`${part.key}-details`} className="matter-detailsRow">
                <TableCell colSpan={hasApps ? 5 : 4}>{detailsOf(part)}</TableCell>
              </TableRow>
            ),
          ])}
        </Table>
      )}
      <p className="matter-hint">
        {parts.skipped > 0 && `${t('matter.labels.devices-skipped', { count: parts.skipped })} `}
        {t('matter.labels.devices-hint')}
        {' '}
        <Link to="/configurator">{t('matter.labels.devices-link')}</Link>
        .
      </p>
    </Card>
  );
};
