import { observer } from 'mobx-react-lite';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import { Table, TableCell, TableRow, type TableCellSortDirection } from '@/components/table';
import { Tag } from '@/components/tag';
import { configuratorStore, type Adapter, type Device } from '@/stores/device-configurator';
import type { OverviewColumn, OverviewProps } from '../types';
import {
  adapterLabel, deviceLabel, exposureReason, hasLostBinding, isSwitchedOnFor, matchesQuery, UNESCAPED,
} from '../utils';

export const Overview = observer(({ query = '', onSelect }: OverviewProps) => {
  const { t, i18n } = useTranslation();
  // Adapters without the api are switched on their own page: no column.
  const adapters = configuratorStore.adapters
    .filter(({ id }) => configuratorStore.exposure.of(id)?.state !== 'no_api');

  const [column, setColumn] = useState<OverviewColumn>('zone');
  const [direction, setDirection] = useState<TableCellSortDirection>('asc');

  // Adapter state for the device: 0 switched on, 1 unknown or pending, 2 off.
  const rank = (device: Device, adapter: Adapter) => {
    if (configuratorStore.exposure.of(adapter.id)?.state !== 'ok') {
      return 1;
    }
    return isSwitchedOnFor(device, adapter) ? 0 : 2;
  };

  // Check: switched on; empty: off or pending; dash: the adapter did not answer.
  const stateOf = (device: Device, adapter: Adapter): ReactNode => {
    const read = configuratorStore.exposure.of(adapter.id);
    if (!read) {
      return <span className="configurator-adapterState" />;
    }
    if (read.state !== 'ok') {
      const reason = exposureReason(read);
      return (
        <span className="configurator-adapterState" title={reason}>
          <span aria-hidden="true">—</span>
          <span className="sr-only">{reason}</span>
        </span>
      );
    }
    const isOn = isSwitchedOnFor(device, adapter);
    const text = t(`configurator.labels.${isOn ? 'exposure-on' : 'exposure-off'}`);
    return (
      <span className="configurator-adapterState" title={text}>
        {isOn && (
          <CheckIcon className="configurator-adapterCheck configurator-adapterCheckOn" aria-hidden="true" />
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
    const adapter = adapters.find(({ id }) => `adapter:${id}` === column);
    return adapter ? sign * (rank(a, adapter) - rank(b, adapter)) || a.name.localeCompare(b.name) : 0;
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
          {adapters.map((adapter) => heading(`adapter:${adapter.id}`, adapterLabel(adapter, i18n.language)))}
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
            {adapters.map((adapter) => <TableCell key={adapter.id}>{stateOf(device, adapter)}</TableCell>)}
          </TableRow>
        ))}
      </Table>
    </section>
  );
});
