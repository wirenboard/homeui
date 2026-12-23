import { observer } from 'mobx-react-lite';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import { Icon } from '@/components/icon';
import { Table, TableCell, TableRow, type TableCellSortDirection } from '@/components/table';
import { Tag } from '@/components/tag';
import { configuratorStore, type Connector, type Device } from '@/stores/device-configurator';
import type { OverviewColumn, OverviewProps } from '../types';
import {
  connectorLabel, deviceLabel, exposureReason, hasLostBinding, isSwitchedOnFor, matchesQuery, UNESCAPED,
} from '../utils';

export const Overview = observer(({ query = '', onSelect }: OverviewProps) => {
  const { t, i18n } = useTranslation();
  // Connectors without the api are switched on their own page: no column.
  const connectors = configuratorStore.connectors
    .filter(({ id }) => configuratorStore.exposure.of(id)?.state !== 'no_api');

  const [column, setColumn] = useState<OverviewColumn>('zone');
  const [direction, setDirection] = useState<TableCellSortDirection>('asc');

  // Connector state for the device: 0 switched on, 1 unknown or pending, 2 off.
  const rank = (device: Device, connector: Connector) => {
    if (configuratorStore.exposure.of(connector.id)?.state !== 'ok') {
      return 1;
    }
    return isSwitchedOnFor(device, connector) ? 0 : 2;
  };

  // Check: switched on; empty: off or pending; dash: the connector did not answer.
  const stateOf = (device: Device, connector: Connector): ReactNode => {
    const read = configuratorStore.exposure.of(connector.id);
    if (!read) {
      return <span className="configurator-connectorState" />;
    }
    if (read.state !== 'ok') {
      const reason = exposureReason(read);
      return (
        <span className="configurator-connectorState" title={reason}>
          <span aria-hidden="true">—</span>
          <span className="sr-only">{reason}</span>
        </span>
      );
    }
    const isOn = isSwitchedOnFor(device, connector);
    const text = t(`configurator.labels.${isOn ? 'exposure-on' : 'exposure-off'}`);
    return (
      <span className="configurator-connectorState" title={text}>
        {isOn && (
          <Icon icon={CheckIcon} className="configurator-connectorCheckOn" />
        )}
        <span className="sr-only">{text}</span>
      </span>
    );
  };

  // Empty names and zones sort last in both directions; ties go by name.
  const byText = (a: string, b: string) => Number(!a) - Number(!b)
    || (direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a));
  const compare = (a: Device, b: Device) => {
    const sign = direction === 'asc' ? 1 : -1;
    if (column === 'name') {
      return byText(a.name.trim(), b.name.trim());
    }
    if (column === 'zone') {
      return byText(configuratorStore.zoneName(a.zoneId), configuratorStore.zoneName(b.zoneId))
        || a.name.localeCompare(b.name);
    }
    if (column === 'channels') {
      return sign * (a.rows.length - b.rows.length) || a.name.localeCompare(b.name);
    }
    const connector = connectors.find(({ id }) => `connector:${id}` === column);
    return connector ? sign * (rank(a, connector) - rank(b, connector)) || a.name.localeCompare(b.name) : 0;
  };
  const sorted = configuratorStore.devices.filter((device) => matchesQuery(device, query)).sort(compare);

  const toggle = (next: OverviewColumn) => {
    setDirection(next === column && direction === 'asc' ? 'desc' : 'asc');
    setColumn(next);
  };

  const heading = (key: OverviewColumn, label: string) => (
    <TableCell
      key={key}
      sort={{
        onSort: () => toggle(key), isActive: column === key, direction: column === key ? direction : undefined, label,
      }}
    >
      <button type="button" className="configurator-sortLabel" onClick={() => toggle(key)}>{label}</button>
    </TableCell>
  );

  return (
    <section>
      <h4 className="configurator-overviewTitle">{t('configurator.labels.overview')}</h4>
      <Table isFullWidth>
        <TableRow isHeading>
          {heading('name', t('configurator.labels.device'))}
          {heading('zone', t('configurator.labels.zone'))}
          {heading('channels', t('configurator.labels.parts'))}
          {connectors.map((connector) =>
            heading(`connector:${connector.id}`, connectorLabel(connector, i18n.language)))}
        </TableRow>

        {sorted.map((device) => (
          <TableRow
            key={device.id}
            className="configurator-overviewRow"
            aria-label={t('configurator.labels.open-device', { ...UNESCAPED, name: device.name })}
            onClick={() => onSelect(device.id)}
          >
            <TableCell>
              <span className="configurator-overviewName">
                {deviceLabel(device)}
                {hasLostBinding(device) && <Tag variant="warn">{t('configurator.labels.not-found')}</Tag>}
                {configuratorStore.nameConflicts.has(device.id) && (
                  <Tag variant="warn">{t('configurator.labels.name-duplicate')}</Tag>
                )}
              </span>
            </TableCell>
            <TableCell>{configuratorStore.zoneName(device.zoneId)}</TableCell>
            <TableCell>{device.rows.length}</TableCell>
            {connectors.map((connector) => <TableCell key={connector.id}>{stateOf(device, connector)}</TableCell>)}
          </TableRow>
        ))}
      </Table>
    </section>
  );
});
