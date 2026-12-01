import { observer } from 'mobx-react-lite';
import { useState, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import EditSquareIcon from '@/assets/icons/edit-square.svg';
import MoreIcon from '@/assets/icons/more.svg';
import PlusIcon from '@/assets/icons/plus.svg';
import TrashIcon from '@/assets/icons/trash.svg';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Confirm } from '@/components/confirm';
import { FormField } from '@/components/form/form-field';
import { Input } from '@/components/input';
import { Popup } from '@/components/popup';
import { Tag } from '@/components/tag';
import { Tree, type TreeItem } from '@/components/tree';
import { configuratorStore, rowName, stable, zoneNameError, type Device, type Zone } from '@/stores/configurator';
import type { DeviceListProps } from '../types';
import { hasLostBinding, incompleteChannels, UNESCAPED } from '../utils';

export const DeviceList = observer(({
  onAdd, onAddEmpty, onClear, onSelect,
}: DeviceListProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [renamed, setRenamed] = useState<Zone | null>(null);
  const { devices, zones, selection, savedModel, isOverview } = configuratorStore;
  const saved = new Map(savedModel.devices.map((device) => [device.id, stable(device)]));
  const needle = query.trim().toLowerCase();

  const shown = devices.filter((device) => !needle || [
    device.name,
    configuratorStore.zoneName(device.zoneId),
    ...device.rows.flatMap((row) => [rowName(device, row), ...Object.values(row.bind)]),
  ].join(' ').toLowerCase().includes(needle));

  // Без поиска видны и пустые зоны, иначе их не переименовать и не удалить.
  const groups = Array.from(new Set([
    ...shown.map((device) => device.zoneId),
    ...(needle ? [] : zones.map((zone) => zone.id)),
  ])).sort((a, b) => Number(!a) - Number(!b)
    || configuratorStore.zoneName(a).localeCompare(configuratorStore.zoneName(b)));
  const renameError = renamed && zoneNameError(zones, renamed.id, renamed.name);

  const choose = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  const mark = (device: Device) => {
    if (!saved.has(device.id)) {
      return t('configurator.labels.new');
    }
    return saved.get(device.id) !== stable(device) ? t('configurator.labels.changed') : null;
  };

  const item = (device: Device): TreeItem => {
    const tag = mark(device);
    return {
      id: device.id,
      label: (
        <span className="configurator-treeDevice">
          <span className="configurator-listText">
            <span className="configurator-listTitle">{device.name || t('configurator.labels.new-device')}</span>
            {!device.rows.length && <span>{t('configurator.labels.channels-none')}</span>}
          </span>
          {!!incompleteChannels([device]).length && <Tag variant="danger">{t('configurator.labels.incomplete')}</Tag>}
          {hasLostBinding(device) && <Tag variant="warn">{t('configurator.labels.not-found')}</Tag>}
          {configuratorStore.nameConflicts.has(device.id) && (
            <Tag variant="warn">{t('configurator.labels.name-duplicate')}</Tag>
          )}
          {tag && <Tag variant="gray">{tag}</Tag>}
        </span>
      ),
    };
  };

  // Значок действия внутри строки дерева: сама строка — button, поэтому span, как у сворачивания в Tree.
  const zoneAction = (label: string, icon: ReactElement, action: () => void) => {
    const run = (ev: MouseEvent | KeyboardEvent) => {
      ev.stopPropagation();
      ev.preventDefault();
      action();
    };
    return (
      <span
        role="button"
        tabIndex={0}
        className="configurator-zoneAction"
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
        {!!id && zoneAction(
          t('configurator.buttons.rename-zone', { ...UNESCAPED, name }),
          <EditSquareIcon />,
          () => setRenamed({ id, name }),
        )}
        {!!id && !configuratorStore.isZoneUsed(id) && zoneAction(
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

  return (
    <Card
      className="configurator-list"
      heading={t('configurator.labels.devices')}
      variant="secondary"
      indicator={(
        <div className="configurator-splitButton">
          <Button
            size="small"
            icon={<PlusIcon />}
            label={t('configurator.buttons.add')}
            aria-haspopup="dialog"
            onClick={onAddEmpty}
          />
          <Popup
            isOpen={isMenuOpen}
            placement="bottom-end"
            content={(
              <div className="configurator-menu">
                <button type="button" className="configurator-menuItem" onClick={() => choose(onAdd)}>
                  {t('configurator.labels.devices-title')}
                </button>
                {!!devices.length && (
                  <button
                    type="button"
                    className="configurator-menuItem configurator-menuItemDanger"
                    onClick={() => choose(onClear)}
                  >
                    {t('configurator.buttons.clear-all')}
                  </button>
                )}
              </div>
            )}
            onOpenChange={setMenuOpen}
          >
            <Button
              size="small"
              variant="secondary"
              icon={<MoreIcon />}
              aria-label={t('configurator.buttons.more-actions')}
              title={t('configurator.buttons.more-actions')}
            />
          </Popup>
        </div>
      )}
    >
      <Input
        type="text"
        value={query}
        placeholder={t('configurator.labels.search')}
        ariaLabel={t('configurator.labels.search')}
        isFullWidth
        onChange={(value) => setQuery(String(value))}
      />

      {!!tree.length && (
        <div className="configurator-tree">
          <Tree
            data={tree}
            activeId={isOverview ? '' : selection?.id ?? ''}
            onItemClick={({ id }) => {
              if (devices.some((device) => device.id === id)) {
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
    </Card>
  );
});
