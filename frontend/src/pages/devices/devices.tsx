import { observer } from 'mobx-react-lite';
import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import CodeIcon from '@/assets/icons/code.svg';
import CollapseIcon from '@/assets/icons/collapse.svg';
import ExpandIcon from '@/assets/icons/expand.svg';
import ModbusIcon from '@/assets/icons/modbus.svg';
import SystemDeviceIcon from '@/assets/icons/system-device.svg';
import TrashIcon from '@/assets/icons/trash.svg';
import ZigbeeIcon from '@/assets/icons/zigbee.svg';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Cell } from '@/components/cell';
import { ColumnsWrapper, useMaxColumns, MIN_COLUMN_WIDTH } from '@/components/columns-wrapper';
import { Confirm } from '@/components/confirm';
import { Dropdown, type Option } from '@/components/dropdown';
import { Icon, IconSize } from '@/components/icon';
import { SearchBar } from '@/components/search-bar';
import { Tooltip } from '@/components/tooltip';
import { PageLayout } from '@/layouts/page';
import { ColumnsEditor } from '@/pages/dashboards/[slug]/components/columns-editor';
import { authStore, UserRole } from '@/stores/auth';
import { devicesStore, DeviceType } from '@/stores/devices';
import { readViewPreferences, writeViewPreferences } from '@/utils/view-preferences';
import { type DeviceCardProps, type DevicesViewPrefs } from './types';
import './styles.css';

const VIEW_KEY = 'devices';

const DEFAULTS: DevicesViewPrefs = { columns: null, order: null };

function readPrefs(): DevicesViewPrefs {
  const prefs = readViewPreferences(VIEW_KEY, DEFAULTS);
  if (prefs.columns !== null && (!Number.isFinite(prefs.columns) || prefs.columns < 1)) {
    prefs.columns = null;
  }
  if (prefs.order !== null && !Array.isArray(prefs.order)) {
    prefs.order = null;
  }
  return prefs;
}

function savePrefs(prefs: DevicesViewPrefs) {
  writeViewPreferences(VIEW_KEY, prefs, DEFAULTS);
}

function distributeToColumns(flat: string[], count: number): string[][] {
  const unique = [...new Set(flat)];
  const result: string[][] = Array.from({ length: count }, () => []);
  unique.forEach((id, i) => result[i % count].push(id));
  return result;
}

function reconcileOrder(deviceIds: string[], savedOrder: string[][]): string[][] {
  const available = new Set(deviceIds);
  const columns: string[][] = [];
  for (const col of savedOrder) {
    const filtered: string[] = [];
    for (const id of col) {
      if (available.has(id)) {
        filtered.push(id);
        available.delete(id);
      }
    }
    columns.push(filtered);
  }
  if (available.size > 0) {
    available.forEach((id) => {
      const shortest = columns.reduce((a, b) => (a.length <= b.length ? a : b));
      shortest.push(id);
    });
  }
  return columns;
}

const DeviceCard = observer(({ deviceId, actions }: DeviceCardProps) => {
  const device = devicesStore.devices.get(deviceId);
  const cardRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [inViewport, setInViewport] = useState(false);
  const lastHeight = useRef<number>(undefined);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        // A busy main thread can batch several entries for the card, only the last one is current.
        const entry = entries[entries.length - 1];
        if (!entry.isIntersecting && bodyRef.current) {
          lastHeight.current = bodyRef.current.offsetHeight;
        }
        setInViewport(entry.isIntersecting);
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!device) return null;

  return (
    <div ref={cardRef}>
      <Card
        heading={device.name}
        indicator={
          <>
            {device.type === DeviceType.Virtual && <Icon icon={CodeIcon} size={IconSize.Small} />}
            {device.type === DeviceType.System && <Icon icon={SystemDeviceIcon} size={IconSize.Small} />}
            {device.type === DeviceType.Modbus && <Icon icon={ModbusIcon} size={IconSize.Small} />}
            {device.type === DeviceType.Zigbee && <Icon icon={ZigbeeIcon} size={IconSize.Small} />}
          </>
        }
        id={deviceId}
        actions={actions}
        toggleBody={device.toggleDeviceVisibility}
        isBodyVisible={device.isVisible}
        withError={!!device.error}
      >
        <div ref={bodyRef} style={!inViewport && lastHeight.current ? { minHeight: lastHeight.current } : undefined}>
          {device.visibleCells.map((cell) => (
            <Cell cell={cell} key={cell.id} isVisible={inViewport} />
          ))}
        </div>
      </Card>
    </div>
  );
});

const DevicesPage = observer(() => {
  const { t } = useTranslation();
  const [deletedDeviceId, setDeletedDeviceId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [prefs, setPrefs] = useState<DevicesViewPrefs>(readPrefs);
  const [isEditLayout, setIsEditLayout] = useState(false);
  const [draftOrder, setDraftOrder] = useState<string[][] | null>(null);
  const [draftColumnCount, setDraftColumnCount] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const maxColumns = useMaxColumns(containerRef, devicesStore.filteredDevices.size > 0);

  const effectiveColumns = prefs.columns !== null && prefs.columns > maxColumns
    ? maxColumns
    : prefs.columns;

  const startEditLayout = useCallback(() => {
    const ids = Array.from(devicesStore.filteredDevices.keys());
    const cols = effectiveColumns ?? Math.max(1, maxColumns);
    if (prefs.order) {
      const reconciled = reconcileOrder(ids, prefs.order);
      setDraftOrder(reconciled.length === cols
        ? reconciled
        : distributeToColumns(reconciled.flat(), cols));
    } else {
      setDraftOrder(distributeToColumns(ids, cols));
    }
    setDraftColumnCount(effectiveColumns);
    setIsEditLayout(true);
  }, [prefs, maxColumns]);

  const cancelEditLayout = useCallback(() => {
    setDraftOrder(null);
    setDraftColumnCount(null);
    setIsEditLayout(false);
  }, []);

  const saveEditLayout = useCallback(() => {
    if (draftOrder) {
      const next: DevicesViewPrefs = {
        ...prefs,
        order: draftOrder,
        columns: draftColumnCount,
      };
      setPrefs(next);
      savePrefs(next);
    }
    setDraftOrder(null);
    setDraftColumnCount(null);
    setIsEditLayout(false);
  }, [draftOrder, draftColumnCount, prefs]);

  const handleEditorChange = useCallback((newColumns: string[][], newColumnCount: number | null) => {
    setDraftOrder(newColumns);
    setDraftColumnCount(newColumnCount);
  }, []);

  const typeFilterMap: Record<string, DeviceType> = {
    system: DeviceType.System,
    virtual: DeviceType.Virtual,
    modbus: DeviceType.Modbus,
    zigbee: DeviceType.Zigbee,
    dali: DeviceType.DALI,
  };
  const typeLabelKeys: Record<string, string> = {
    system: 'devices.labels.type-system',
    virtual: 'devices.labels.type-virtual',
    modbus: 'devices.labels.type-modbus',
    zigbee: 'devices.labels.type-zigbee',
    dali: 'devices.labels.type-dali',
  };

  const typeOptions = useMemo(() => {
    const presentTypes = new Set(
      Array.from(devicesStore.filteredDevices.values()).map((device) => device.type),
    );
    return [
      { value: null, label: t('devices.labels.all-devices') },
      ...Object.entries(typeFilterMap)
        .filter(([_, type]) => presentTypes.has(type))
        .map(([key]) => ({ value: key, label: t(typeLabelKeys[key]) })),
    ];
  }, [devicesStore.filteredDevices, t]);

  const displayedIds = useMemo(() => {
    const devices = devicesStore.filteredDevices;
    let ids = Array.from(devices.keys());
    if (typeFilter) {
      ids = ids.filter((id) => devices.get(id)?.type === typeFilterMap[typeFilter]);
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      ids = ids.filter((id) => {
        const device = devices.get(id);
        return id.toLowerCase().includes(query)
          || device?.name.toLowerCase().includes(query);
      });
    }
    return ids;
  }, [devicesStore.filteredDevices, typeFilter, searchQuery]);

  const deferredIds = useDeferredValue(displayedIds);

  if (!localStorage.getItem('foldedDevices')) {
    localStorage.setItem('foldedDevices', JSON.stringify([]));
  }

  const actions = useMemo(() => isEditLayout ? [] : [
    {
      title: t('devices.labels.delete'),
      action: (id: string) => setDeletedDeviceId(id),
      icon: TrashIcon,
      isPopupAction: true,
    },
  ], [isEditLayout, t]);

  const renderDevice = useCallback((deviceId: string) => (
    <DeviceCard deviceId={deviceId} actions={actions} />
  ), [actions]);

  const viewColumnItems = useMemo(() => {
    if (!prefs.order || typeFilter || searchQuery) return undefined;
    return reconcileOrder(deferredIds, prefs.order).map((col) =>
      col.map((id) => <Fragment key={id}>{renderDevice(id)}</Fragment>),
    );
  }, [deferredIds, prefs.order, typeFilter, searchQuery, renderDevice]);
  const deviceElements = useMemo(() =>
    deferredIds.map((id) => (
      <Fragment key={id}>{renderDevice(id)}</Fragment>
    )),
  [deferredIds, renderDevice]);
  return (
    <PageLayout
      title={t('devices.title')}
      hasRights={authStore.hasRights(UserRole.Operator)}
      actions={
        <>
          {!isEditLayout && (
            <SearchBar
              value={searchQuery}
              placeholder={t('devices.labels.search')}
              ariaLabel={t('devices.labels.search')}
              onChange={setSearchQuery}
            />
          )}
          {!isEditLayout && typeOptions.length > 2 && (
            <Dropdown
              value={typeFilter}
              options={typeOptions}
              ariaLabel={t('devices.labels.filter-type')}
              className="devices-filter"
              onChange={(option: Option<string>) => setTypeFilter(option?.value ?? null)}
            />
          )}
          {!isEditLayout && displayedIds.length > 0 && (
            <Button
              label={t('common.buttons.edit-layout')}
              variant="secondary"
              onClick={startEditLayout}
            />
          )}
          {isEditLayout && (
            <>
              <Button
                label={t('common.buttons.cancel-layout')}
                variant="secondary"
                onClick={cancelEditLayout}
              />
              <Button
                label={t('common.buttons.save-layout')}
                onClick={saveEditLayout}
              />
            </>
          )}
          {!isEditLayout && (
            <Tooltip
              text={devicesStore.hasOpenedDivices ? t('devices.labels.collapse') : t('devices.labels.expand')}
            >
              <Button
                variant="secondary"
                aria-label={devicesStore.hasOpenedDivices ? t('devices.labels.collapse') : t('devices.labels.expand')}
                icon={devicesStore.hasOpenedDivices ? CollapseIcon : ExpandIcon}
                onClick={devicesStore.toggleDevices}
              />
            </Tooltip>
          )}
        </>
      }
    >
      <section className="devices" ref={containerRef}>
        {displayedIds.length ? (
          <>
            {isEditLayout && draftOrder ? (
              <ColumnsEditor
                columns={draftOrder}
                columnCount={draftColumnCount}
                maxColumns={maxColumns}
                renderWidget={renderDevice}
                onChange={handleEditorChange}
              />
            ) : (
              <ColumnsWrapper
                columnClassName="devices-column"
                baseColumnWidth={MIN_COLUMN_WIDTH}
                columnCount={effectiveColumns ?? undefined}
                columnItems={viewColumnItems}
              >
                {!viewColumnItems && deviceElements}
              </ColumnsWrapper>
            )}
          </>
        ) : (
          <Alert variant="info">
            {t('devices.labels.nothing')}
          </Alert>
        )}
      </section>

      <Confirm
        isOpened={!!deletedDeviceId}
        heading={t('devices.prompt.delete-title')}
        variant="danger"
        closeCallback={() => setDeletedDeviceId(null)}
        confirmCallback={() => {
          devicesStore.deleteDevice(deletedDeviceId);
          setDeletedDeviceId(null);
        }}
      >
        <Trans
          i18nKey="devices.prompt.delete-description"
          values={{
            name: devicesStore.devices.get(deletedDeviceId)?.name,
          }}
          components={[<b key="device-name" />]}
          shouldUnescape
        />
      </Confirm>
    </PageLayout>
  );
});

export default DevicesPage;
