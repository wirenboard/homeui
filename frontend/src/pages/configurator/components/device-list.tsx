import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useState, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import EditSquareIcon from '@/assets/icons/edit-square.svg';
import TrashIcon from '@/assets/icons/trash.svg';
import WarnIcon from '@/assets/icons/warn.svg';
import { Button } from '@/components/button';
import { Confirm } from '@/components/confirm';
import { FormField } from '@/components/form/form-field';
import { Input } from '@/components/input';
import { Tooltip } from '@/components/tooltip';
import { Tree, type TreeItem } from '@/components/tree';
import { configuratorStore, zoneNameError, type Device, type Zone } from '@/stores/configurator';
import type { DeviceListProps } from '../types';
import { hasLostBinding, incompleteChannels, matchesQuery, UNESCAPED } from '../utils';

const OVERVIEW_ID = 'overview';

export const DeviceList = observer(({
  query = '', onOverview, onSelect,
}: DeviceListProps) => {
  const { t } = useTranslation();
  const [renamed, setRenamed] = useState<Zone | null>(null);
  const [removed, setRemoved] = useState<Device | null>(null);
  const { devices, zones, selection, isOverview } = configuratorStore;
  const shown = devices.filter((device) => matchesQuery(device, query));

  // Без поиска видны и пустые зоны, иначе их не переименовать и не удалить.
  const groups = Array.from(new Set([
    ...shown.map((device) => device.zoneId),
    ...(query.trim() ? [] : zones.map((zone) => zone.id)),
  ])).sort((a, b) => Number(!a) - Number(!b)
    || configuratorStore.zoneName(a).localeCompare(configuratorStore.zoneName(b)));
  const renameError = renamed && zoneNameError(zones, renamed.id, renamed.name);

  const item = (device: Device): TreeItem => {
    const isIncomplete = !!incompleteChannels([device]).length;
    const problems = [
      isIncomplete && t('configurator.labels.incomplete'),
      hasLostBinding(device) && t('configurator.labels.not-found'),
      configuratorStore.nameConflicts.has(device.id) && t('configurator.labels.name-duplicate'),
    ].filter(Boolean).join(', ');
    return {
      id: device.id,
      label: (
        <span className="configurator-treeDevice">
          <span className="configurator-listText">
            <span className="configurator-listTitle">{device.name || t('configurator.labels.new-device')}</span>
            {!device.rows.length && <span>{t('configurator.labels.channels-none')}</span>}
          </span>
          {!!problems && (
            <Tooltip text={problems}>
              <WarnIcon
                className={classNames('configurator-warnIcon', { 'configurator-warnIconDanger': isIncomplete })}
                role="img"
                aria-hidden={false}
                aria-label={problems}
              />
            </Tooltip>
          )}
          {rowAction(
            t('configurator.buttons.remove-device', {
              ...UNESCAPED, name: device.name || t('configurator.labels.new-device'),
            }),
            <TrashIcon />,
            () => setRemoved(device),
          )}
        </span>
      ),
    };
  };

  // Значок действия внутри строки дерева: сама строка — button, поэтому span, как у сворачивания в Tree.
  const rowAction = (label: string, icon: ReactElement, action: () => void) => {
    const run = (ev: MouseEvent | KeyboardEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
      action();
    };
    return (
      <span
        role="button"
        tabIndex={0}
        className="configurator-rowAction"
        aria-label={label}
        title={label}
        onClick={run}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            run(ev);
          }
        }}
      >
        {icon}
      </span>
    );
  };

  const zoneLabel = (id: string) => {
    const name = configuratorStore.zoneName(id);
    return (
      <span className="configurator-treeGroup">
        <span>{name || t('configurator.labels.no-group')}</span>
        {!!id && rowAction(
          t('configurator.buttons.rename-zone', { ...UNESCAPED, name }),
          <EditSquareIcon />,
          () => setRenamed({ id, name }),
        )}
        {!!id && !configuratorStore.isZoneUsed(id) && rowAction(
          t('configurator.buttons.remove-zone', { ...UNESCAPED, name }),
          <TrashIcon />,
          () => configuratorStore.removeZone(id),
        )}
      </span>
    );
  };

  // Зоны — ветки дерева; пока зон нет, список плоский.
  const tree: TreeItem[] = groups.some(Boolean)
    ? groups.map((group) => ({
      id: `group:${group}`,
      label: zoneLabel(group),
      children: shown.filter((device) => device.zoneId === group).map(item),
    }))
    : shown.map(item);
  const overview: TreeItem[] = onOverview && devices.length ? [{
    id: OVERVIEW_ID,
    label: t('configurator.labels.all-devices'),
  }] : [];

  return (
    <section className="configurator-list" aria-label={t('configurator.labels.devices')}>
      {!!(overview.length || tree.length) && (
        <div className="configurator-tree">
          <Tree
            data={[...overview, ...tree]}
            activeId={isOverview ? OVERVIEW_ID : selection?.id ?? ''}
            onItemClick={({ id }) => {
              if (id === OVERVIEW_ID) {
                onOverview();
              } else if (devices.some((device) => device.id === id)) {
                configuratorStore.select({ id });
                onSelect();
              }
            }}
          />
        </div>
      )}

      {!shown.length && (
        <p className="configurator-empty">
          {devices.length ? t('configurator.labels.nothing-found') : t('configurator.labels.no-devices')}
        </p>
      )}

      <Confirm
        isOpened={!!removed}
        heading={t('configurator.labels.remove-title')}
        variant="danger"
        acceptLabel={t('configurator.buttons.remove')}
        closeCallback={() => setRemoved(null)}
        confirmCallback={() => {
          configuratorStore.removeDevice(removed.id);
          setRemoved(null);
        }}
      >
        <Trans
          i18nKey="configurator.labels.remove-prompt"
          values={{ name: removed?.name || t('configurator.labels.new-device') }}
          components={[<b key="device-name" />]}
          shouldUnescape
        />
      </Confirm>

      <Confirm
        isOpened={!!renamed}
        heading={t('configurator.labels.rename-zone-title')}
        acceptLabel={t('configurator.buttons.rename')}
        isDisabled={!!renameError}
        closeCallback={() => setRenamed(null)}
        confirmCallback={() => {
          configuratorStore.renameZone(renamed.id, renamed.name);
          setRenamed(null);
        }}
      >
        <FormField error={renameError && t(`configurator.labels.zone-name-${renameError}`)}>
          <Input
            type="text"
            value={renamed?.name ?? ''}
            ariaLabel={t('configurator.labels.group')}
            isInvalid={!!renameError}
            isFullWidth
            autoFocus
            onChange={(name) => setRenamed({ ...renamed, name: String(name) })}
          />
        </FormField>
      </Confirm>
    </section>
  );
});
