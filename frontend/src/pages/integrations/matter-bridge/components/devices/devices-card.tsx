import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { Link } from 'react-router-dom';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Card } from '@/components/card';
import { Table, TableCell, TableRow } from '@/components/table';
import type { MatterBridgePart, MatterBridgePartKey } from '@/stores/matter-bridge';
import { useOpened } from '../../hooks';
import { partName, partsByDevice } from '../../utils';
import { DetailsToggle } from '../common';
import {
  DeviceBand, DeviceName, PartSeenBy, PartChannels, PartName,
} from './device-row';
import { PartDetails } from './part-details';
import type { DevicesCardProps } from './types';
import '../common/styles.css';
import './styles.css';

export const DevicesCard = ({
  parts, fabrics = [], isUnread = false, structure,
}: DevicesCardProps) => {
  const { t } = useTranslation();
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [isOpened, toggle] = useOpened<MatterBridgePartKey>();
  const hasApps = fabrics.length > 0;
  const devices = partsByDevice(parts.list);
  // Said only where it tells something: a device of several parts, given part by part.
  const saysPartsApart = structure !== 'parts_as_composed_device' && devices.some((device) => device.length > 1);

  const toggleOf = (part: MatterBridgePart) => (
    <DetailsToggle
      isOpened={isOpened(part.key)}
      label={t('matter-bridge.buttons.part-details', { name: partName(part, t) })}
      onToggle={() => toggle(part.key)}
    />
  );

  const rowClass = (part: MatterBridgePart) => classNames({ 'matterBridge-rowOff': !part.exposed });
  // In the table no rule between the parts of one device, so they read as one.
  const tableRowClass = (part: MatterBridgePart) => (
    classNames(rowClass(part), { 'matterBridge-rowInDevice': !part.device.last })
  );

  const detailsOf = (part: MatterBridgePart) => (
    <PartDetails part={part} fabrics={fabrics} />
  );

  let emptyText = t('matter-bridge.labels.devices-empty');
  if (parts.not_given > 0) {
    emptyText = t('matter-bridge.labels.devices-none-given');
  }
  if (parts.skipped > 0) {
    emptyText = t('matter-bridge.labels.devices-none-read');
  }
  if (isUnread) {
    emptyText = t('matter-bridge.labels.devices-unread');
  }

  const partRows = (
    <div className="matterBridge-deviceList">
      {devices.map((list) => (
        <div className="matterBridge-device" key={list[0].device.did}>
          <DeviceBand part={list[0]} />
          <ul className="matterBridge-rows">
            {list.map((part) => (
              <li className={classNames('matterBridge-row', rowClass(part))} key={part.key}>
                <div className="matterBridge-rowMain">
                  <PartName part={part} />
                  <div className="matterBridge-rowBlock"><PartChannels part={part} /></div>
                  <div className="matterBridge-rowBlock"><PartSeenBy part={part} fabrics={fabrics} isLabeled /></div>
                </div>
                <div className="matterBridge-rowAction">{toggleOf(part)}</div>
                {isOpened(part.key) && detailsOf(part)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <Card className="matterBridge-card matterBridge-devices" heading={t('matter-bridge.labels.devices')}>
      {parts.list.length === 0 && (
        <p>{emptyText}</p>
      )}
      {saysPartsApart && (
        <p className="matterBridge-hint matterBridge-hintLead">{t('matter-bridge.labels.devices-parts-apart')}</p>
      )}
      {parts.list.length > 0 && isMobile && partRows}
      {parts.list.length > 0 && !isMobile && (
        <Table isFullWidth>
          <TableRow isHeading>
            <TableCell width="20%">{t('matter-bridge.labels.column-name')}</TableCell>
            <TableCell width="20%">{t('matter-bridge.labels.column-part')}</TableCell>
            <TableCell className="matterBridge-linesCell">{t('matter-bridge.labels.column-passed')}</TableCell>
            {hasApps && (
              <TableCell className="matterBridge-linesCell" width="22%">
                {t('matter-bridge.labels.column-apps')}
              </TableCell>
            )}
            <TableCell>
              <span className="sr-only">{t('matter-bridge.labels.column-actions')}</span>
            </TableCell>
          </TableRow>

          {parts.list.flatMap((part) => [
            <TableRow key={part.key} className={tableRowClass(part)}>
              <TableCell className="matterBridge-deviceCell" verticalAlign="top">
                <DeviceName part={part} />
              </TableCell>
              <TableCell verticalAlign="top"><PartName part={part} /></TableCell>
              <TableCell className="matterBridge-linesCell" verticalAlign="top">
                <PartChannels part={part} />
              </TableCell>
              {hasApps && (
                <TableCell className="matterBridge-linesCell" verticalAlign="top">
                  <PartSeenBy part={part} fabrics={fabrics} />
                </TableCell>
              )}
              <TableCell verticalAlign="top">{toggleOf(part)}</TableCell>
            </TableRow>,
            isOpened(part.key) && (
              <TableRow key={`${part.key}-details`} className="matterBridge-detailsRow">
                <TableCell colSpan={hasApps ? 5 : 4}>{detailsOf(part)}</TableCell>
              </TableRow>
            ),
          ])}
        </Table>
      )}
      <p className="matterBridge-hint">
        {parts.skipped > 0 && `${t('matter-bridge.labels.devices-skipped', { count: parts.skipped })} `}
        {parts.not_given > 0 && `${t('matter-bridge.labels.devices-not-given', { count: parts.not_given })} `}
        {t('matter-bridge.labels.devices-hint')}
        {' '}
        <Link to="/integrations/device-configurator">{t('matter-bridge.labels.devices-link')}</Link>
        .
      </p>
    </Card>
  );
};
