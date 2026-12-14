import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronRightIcon from '@/assets/icons/chevron-right.svg';
import EditSquareIcon from '@/assets/icons/edit-square.svg';
import PlusIcon from '@/assets/icons/plus.svg';
import TrashIcon from '@/assets/icons/trash.svg';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { StringField } from '@/components/form';
import { Input } from '@/components/input';
import {
  CHANNEL_CLASSES, configuratorStore, findType, hasUnit, inheritedName, isUnnamed, MAX_PARTS, MAX_PARTS_TOTAL,
  MAX_SAME_TYPE, primaryRole, rowKey, rowName, splitKey, typeRoles, unnamedRows,
  type ChannelClass,
  type DeviceRow,
  type RoleId,
} from '@/stores/device-configurator';
import { devicesStore, type Cell } from '@/stores/devices';
import type { DevicePanelProps } from '../types';
import {
  classifyCell, defaultName, deviceControls, listDevices, liveControls, MAX_NAME_LENGTH,
  typeName, UNESCAPED,
} from '../utils';
import { AdapterSwitches } from './adapter-switches';
import { NameLength } from './name-length';
import { RoleSelect } from './role-select';
import { TypeChoice } from './type-choice';
import { UnitField } from './unit-field';
import { ZoneField } from './zone-field';

const LIT_MS = 2500;

export const DevicePanel = observer(({
  item, isJustAdded, onAddRows,
}: DevicePanelProps) => {
  const { t } = useTranslation();
  const devices = listDevices(true);

  const [collapsed, setCollapsed] = useState<number[]>([]);
  const [editedName, setEditedName] = useState<number | null>(null);
  const isAllCollapsed = item.rows.every((row) => collapsed.includes(rowKey(row)));
  const listRef = useRef<HTMLUListElement>(null);
  const fieldsRef = useRef<HTMLDivElement>(null);
  const knownKeys = useRef(item.rows.map(rowKey));
  const linkedPid = configuratorStore.selection?.pid;
  const [litKey, setLitKey] = useState<number | null>(null);

  useEffect(() => {
    if (!isJustAdded) {
      return undefined;
    }
    // Deferred: the closing add dialog returns the focus to its opener in a microtask.
    const timer = setTimeout(() => {
      const name = fieldsRef.current?.querySelector('input');
      name?.focus();
      name?.select();
    });
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const row = item.rows.find((one) => one.pid === linkedPid);
    if (!row) {
      return undefined;
    }
    const key = rowKey(row);
    setCollapsed((keys) => keys.filter((one) => one !== key));
    setLitKey(key);
    listRef.current?.querySelector(`[data-row="${key}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    const timer = setTimeout(() => setLitKey(null), LIT_MS);
    return () => clearTimeout(timer);
  }, [item.id, linkedPid]);

  useEffect(() => {
    const added = item.rows.find((row) => !knownKeys.current.includes(rowKey(row)));
    knownKeys.current = item.rows.map(rowKey);
    if (added) {
      listRef.current?.querySelector(`[data-row="${rowKey(added)}"]`)
        ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  });

  // An optional role is shown only if some controller channel fits it; a battery only on the part's own devices.
  const hasFit = (role: RoleId, row: DeviceRow) => (role === 'battery'
    ? Object.values(row.bind).filter(Boolean).map((key) => splitKey(key)[0])
    : devices).some((deviceId) => deviceControls(deviceId)
    .some((cell) => CHANNEL_CLASSES[classifyCell(cell).cls].fits.includes(role)));

  const bindRole = (row: DeviceRow, role: RoleId, key: string | null) => {
    const primary = primaryRole(row.type);
    const cell = key ? devicesStore.cells.get(key) : undefined;
    if (cell && role === primary) {
      const { cls, units } = classifyCell(cell);
      configuratorStore.updateRow(row, {
        ...(row.name === typeName(row.type) ? { name: defaultName(row.type, cell, cls) } : {}),
        ...(hasUnit(row.type) && !row.unit ? { unit: units } : {}),
      });
    }
    configuratorStore.bindRole(row, role, key);
  };

  // Live control of the first bound role, if it is primary for its class.
  const primaryChannel = (row: DeviceRow) => {
    const role = typeRoles(row.type).find((typeRole) => row.bind[typeRole]);
    const cell = role && liveControls.meta(...splitKey(row.bind[role])) ? devicesStore.cells.get(row.bind[role]) : null;
    const cls = cell ? classifyCell(cell).cls : null;
    return cell && primaryRole(row.type, cls) === role ? { cell, cls } : null;
  };

  const changeType = (row: DeviceRow, cell: Cell, cls: ChannelClass, typeId: string) => {
    configuratorStore.changeType(
      row,
      typeId,
      primaryRole(typeId, cls),
      row.name === defaultName(row.type, cell, cls) ? defaultName(typeId, cell, cls) : row.name,
    );
  };

  const isPartsFull = item.rows.length >= MAX_PARTS;
  const isConfigFull = configuratorStore.partLimits.count >= MAX_PARTS_TOTAL;
  const unnamed = unnamedRows([item]);

  return (
    <div className="configurator-panel">
      <div ref={fieldsRef} className="configurator-fields">
        <div>
          <StringField
            title={t('configurator.labels.device-name')}
            value={item.name}
            placeholder={t('configurator.labels.new-device')}
            maxLength={MAX_NAME_LENGTH}
            error={(configuratorStore.nameConflicts.has(item.id) && t('configurator.labels.name-taken'))
              || (configuratorStore.nameless.has(item.id) && t('configurator.labels.name-required'))
              || undefined}
            onChange={(name) => configuratorStore.setName(item, String(name))}
          />
          <NameLength name={item.name} />
        </div>
        <ZoneField value={item.zoneId} onChange={(zoneId) => configuratorStore.setZone(item, zoneId)} />
      </div>

      <AdapterSwitches target={item} />

      <section className="configurator-section">
        <div className="configurator-sectionHead">
          <h3 className="configurator-sectionTitle">
            {t('configurator.labels.parts')}
          </h3>
          <div className="configurator-listActions">
            {item.rows.length > 1 && (
              <Button
                size="small"
                variant="secondary"
                label={t(`configurator.buttons.${isAllCollapsed ? 'expand-all' : 'collapse-all'}`)}
                onClick={() => setCollapsed(isAllCollapsed ? [] : item.rows.map(rowKey))}
              />
            )}
            <Button
              size="small"
              variant="secondary"
              icon={<PlusIcon />}
              label={t('configurator.buttons.add-part')}
              aria-haspopup="dialog"
              disabled={isPartsFull || isConfigFull}
              title={(isPartsFull && t('configurator.labels.parts-limit', { max: MAX_PARTS }))
                || (isConfigFull && t('configurator.labels.parts-total-limit', { max: MAX_PARTS_TOTAL }))
                || undefined}
              onClick={onAddRows}
            />
          </div>
        </div>
        {configuratorStore.partLimits.overDevices.has(item.id) && (
          <Alert variant="danger" size="small" className="configurator-alertInline">
            {t('configurator.labels.too-many-parts', { max: MAX_PARTS })}
          </Alert>
        )}
        {configuratorStore.partLimits.crowdedTypes.get(item.id)?.map((typeId) => (
          <Alert key={typeId} variant="danger" size="small" className="configurator-alertInline">
            {t('configurator.labels.too-many-of-type', { ...UNESCAPED, type: typeName(typeId), max: MAX_SAME_TYPE })}
          </Alert>
        ))}
        {!item.rows.length && <p className="configurator-empty">{t('configurator.labels.parts-none')}</p>}
        <ul ref={listRef} className="configurator-channels configurator-cards">
          {item.rows.map((row) => {
            const roles = findType(row.type).roles
              .filter(([role, isRequired]) => isRequired || row.bind[role] || hasFit(role, row));
            const isCollapsed = collapsed.includes(rowKey(row));
            const title = rowName(item, row) || typeName(row.type);
            const isNameMissing = unnamed.has(row);
            const hint = (isNameMissing && t('configurator.labels.part-name-required'))
              || (isUnnamed(item, row) && t('configurator.labels.part-name-hint')) || '';
            const primary = primaryChannel(row);
            const classTypes = primary ? CHANNEL_CLASSES[primary.cls].types : [];
            const types = !classTypes.length || classTypes.includes(row.type) ? classTypes : [row.type, ...classTypes];
            return (
              <li
                key={rowKey(row)}
                className={classNames('configurator-card', { 'configurator-cardLit': litKey === rowKey(row) })}
                data-row={rowKey(row)}
              >
                <div className="configurator-channelHead configurator-cardHead">
                  <span className="configurator-channelTitle">
                    <button
                      type="button"
                      className="configurator-collapse"
                      aria-expanded={!isCollapsed}
                      aria-label={t('configurator.labels.toggle-part', { ...UNESCAPED, name: title })}
                      onClick={() => setCollapsed(isCollapsed
                        ? collapsed.filter((key) => key !== rowKey(row))
                        : [...collapsed, rowKey(row)])}
                    >
                      {isCollapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
                    </button>
                    {editedName === rowKey(row) ? (
                      <Input
                        className="configurator-channelName"
                        value={row.name}
                        placeholder={hint || inheritedName(item, row)}
                        ariaLabel={t('configurator.labels.name-in-apps')}
                        maxLength={MAX_NAME_LENGTH}
                        isInvalid={isNameMissing}
                        autoFocus
                        onChange={(name) => configuratorStore.updateRow(row, { name: String(name) })}
                        onEnter={() => setEditedName(null)}
                        onBlur={() => setEditedName(null)}
                      />
                    ) : (
                      <>
                        <span
                          className={classNames('configurator-channelText', {
                            'configurator-channelHint': hint && !isNameMissing,
                            'configurator-channelError': isNameMissing,
                          })}
                        >
                          {hint || title}
                        </span>
                        <Button
                          size="small"
                          variant="secondary"
                          icon={<EditSquareIcon />}
                          aria-label={t('configurator.buttons.edit-part-name', { ...UNESCAPED, name: title })}
                          isOutlined
                          onClick={() => setEditedName(rowKey(row))}
                        />
                      </>
                    )}
                  </span>
                  <Button
                    size="small"
                    variant="secondary"
                    icon={<TrashIcon />}
                    aria-label={t('configurator.buttons.remove-part', { ...UNESCAPED, name: title })}
                    onClick={() => configuratorStore.removeRow(item, row)}
                  />
                </div>
                <NameLength name={row.name} isCounterShown={editedName === rowKey(row)} />
                {!isCollapsed && (
                  <div className="configurator-channelBody configurator-cardBody">
                    {hasUnit(row.type) && (
                      <div className="configurator-fields">
                        <UnitField
                          value={row.unit ?? ''}
                          onChange={(unit) => configuratorStore.updateRow(row, { unit })}
                        />
                      </div>
                    )}
                    {types.length > 1 && (
                      <TypeChoice
                        types={types}
                        value={row.type}
                        ariaLabel={`${t('configurator.labels.type')}: ${title}`}
                        onChange={(typeId) => changeType(row, primary.cell, primary.cls, typeId)}
                      />
                    )}
                    {roles.map(([role, isRequired]) => (
                      <RoleSelect
                        key={role}
                        role={role}
                        isRequired={isRequired}
                        options={devicesStore.filteredTopics}
                        value={row.bind[role]}
                        onChange={(key) => bindRole(row, role, key)}
                      />
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
});
