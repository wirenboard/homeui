import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronRightIcon from '@/assets/icons/chevron-right.svg';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { Confirm } from '@/components/confirm';
import { Dropdown, type Option } from '@/components/dropdown';
import { Input } from '@/components/input';
import {
  configuratorStore, recipeModelTitle, recipeSkipped, splitKey, topicOf, typeRoles, type NewDeviceRow, type RoleId,
} from '@/stores/device-configurator';
import { DeviceType, devicesStore } from '@/stores/devices';
import type { BoundChannel, DevicesDialogProps, RoleBinds, ControllerUnit } from '../types';
import { plainUnits, recipeUnits, retype } from '../units';
import {
  deviceControls, deviceTitle, formatValue, isSystemDevice, listDevices, MAX_NAME_LENGTH, roleLabel, UNESCAPED,
} from '../utils';
import { DeviceFold } from './device-fold';
import { NameLength } from './name-length';
import { TypeChoice } from './type-choice';
import { UnitRoles } from './unit-roles';

// Model for devices without a recipe.
const OTHER = '';
const NO_SYSTEM = 'no-system';
// Device types, as in the devices page filter.
const KINDS: Record<string, DeviceType> = {
  system: DeviceType.System,
  virtual: DeviceType.Virtual,
  modbus: DeviceType.Modbus,
  zigbee: DeviceType.Zigbee,
  dali: DeviceType.DALI,
};

export const DevicesDialog = observer(({
  isOpened, onClose, onAdded, onCompose,
}: DevicesDialogProps) => {
  const { t } = useTranslation();
  const [checked, setChecked] = useState<string[]>([]);
  const [types, setTypes] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [groups, setGroups] = useState<Record<string, string>>({});
  // Channel overrides keyed by "dialog row key#device row index".
  const [binds, setBinds] = useState<Record<string, RoleBinds>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [kind, setKind] = useState(NO_SYSTEM);
  const [query, setQuery] = useState('');
  // Manual fold state; by default a single device is expanded, several are folded.
  const [folded, setFolded] = useState<Record<string, boolean>>({});

  const used = configuratorStore.usedKeys;
  const boundOf = (row: NewDeviceRow): BoundChannel[] => Object.entries(row.bind).map(([role, key]) => {
    const cell = devicesStore.cells.get(key);
    return {
      role: role as RoleId, name: cell?.name ?? key, value: formatValue(cell), topic: topicOf(...splitKey(key)),
    };
  });

  const all = listDevices(true).map((id) => {
    const cells = deviceControls(id);
    const serial = configuratorStore.serialDevices[id];
    return {
      id,
      units: recipeUnits(id, cells, used, serial, (index) => t('configurator.labels.recipe-channel', { index }))
        ?? plainUnits(id, cells, used),
      model: recipeModelTitle(id, serial) ?? OTHER,
      skipped: recipeSkipped(id, cells.map((cell) => cell.controlId), serial),
    };
  }).filter(({ units }) => units.length)
    .sort((a, b) => Number(a.model === OTHER) - Number(b.model === OTHER));
  const isKind = (id: string, key: string) => {
    if (key === NO_SYSTEM || key === 'system') {
      return isSystemDevice(id) === (key === 'system');
    }
    return key === 'all' || devicesStore.devices.get(id)?.type === KINDS[key];
  };
  const kinds: Option<string>[] = [
    { value: NO_SYSTEM, label: t('configurator.labels.filter-no-system') },
    { value: 'all', label: t('devices.labels.all-devices') },
    ...Object.keys(KINDS).filter((key) => all.some(({ id }) => isKind(id, key)))
      .map((key) => ({ value: key, label: t(`devices.labels.type-${key}`) })),
  ];
  const devices = all.filter(({ id }) => isKind(id, kind));

  const needle = query.trim().toLowerCase();
  const shown = devices.filter((device) => `${deviceTitle(device.id)} ${device.id}`.toLowerCase().includes(needle));
  const isFolded = (id: string) => folded[id] ?? shown.length > 1;
  const isAllFolded = shown.every(({ id }) => isFolded(id));
  const units = all.flatMap((device) => device.units);
  const chosen = units.filter(({ key }) => checked.includes(key));
  const typeOf = (unit: ControllerUnit) => types[unit.key] ?? unit.suggest ?? unit.rows[0].type;
  const owners = new Map(all.flatMap((device) => device.units.map((unit) => [unit.key, device.id])));
  // The default name is prefixed with the controller device; a typed name is kept as is.
  const nameOf = (unit: ControllerUnit) => {
    const title = deviceTitle(owners.get(unit.key));
    if (names[unit.key] !== undefined) {
      return names[unit.key].trim();
    }
    return unit.name === title ? title : `${title} · ${unit.name}`;
  };
  const taken = new Set(configuratorStore.devices.map((device) => device.name.trim().toLowerCase()));
  const nameError = (unit: ControllerUnit) => {
    const name = nameOf(unit);
    if (!name) {
      return t('configurator.labels.devices-name-empty');
    }
    const isTaken = taken.has(name.toLowerCase());
    const isBad = isTaken || chosen.some((item) => item !== unit && nameOf(item).toLowerCase() === name.toLowerCase());
    return isBad ? t(`configurator.labels.devices-name-${isTaken ? 'taken' : 'repeat'}`, { ...UNESCAPED, name }) : null;
  };
  const isBadName = (unit: ControllerUnit) => !!nameError(unit);

  const rowsOf = (unit: ControllerUnit): NewDeviceRow[] => (
    unit.choices.length ? [retype(unit.rows[0], typeOf(unit))] : unit.rows
  ).map((row, at) => {
    const roles = typeRoles(row.type);
    const bind = { ...row.bind, ...binds[`${unit.key}#${at}`] };
    return {
      ...row,
      bind: Object.fromEntries(roles.filter((role) => bind[role]).map((role) => [role, bind[role]])),
    };
  });

  const check = (keys: string[], isOn: boolean) => setChecked(isOn
    ? Array.from(new Set([...checked, ...keys]))
    : checked.filter((key) => !keys.includes(key)));

  const groupBox = (keys: string[], label: string, title?: string) => {
    const count = keys.filter((key) => checked.includes(key)).length;
    return (
      <Checkbox
        checked={!!keys.length && count === keys.length}
        indeterminate={!!count && count < keys.length}
        title={title}
        ariaLabel={label}
        isDisabled={!keys.length}
        onChange={() => check(keys, count !== keys.length)}
      />
    );
  };

  const groupOptions: Option<string>[] = Array.from(new Set([
    ...configuratorStore.zones.map((zone) => zone.name),
    ...Object.values(groups),
  ].filter(Boolean))).sort((a, b) => a.localeCompare(b)).map((group) => ({ label: group, value: group }));

  const create = () => {
    const created = chosen.map((unit) => {
      const rows = rowsOf(unit);
      const device = configuratorStore.addDevice(
        nameOf(unit),
        rows.length === 1 ? [{ ...rows[0], name: nameOf(unit) }] : rows,
      );
      if (groups[unit.key]) {
        configuratorStore.setZone(device, configuratorStore.addZone(groups[unit.key]));
      }
      return device;
    });
    if (created.length > 1) {
      configuratorStore.showOverview();
    } else {
      onAdded();
    }
    onClose();
  };

  return (
    <Confirm
      className="configurator-devicesDialog"
      isOpened={isOpened}
      heading={t('configurator.labels.devices-title')}
      width={720}
      acceptLabel={t('configurator.buttons.create-devices', chosen.length ? { count: chosen.length } : {})}
      isDisabled={!chosen.length || chosen.some(isBadName)}
      closeCallback={onClose}
      confirmCallback={create}
      isPreventSubmit
    >
      <div className="configurator-addNew configurator-devicesSections">
        {!all.length && <p>{t('configurator.labels.devices-none')}</p>}
        <div className="configurator-devicesOptions">
          <Input
            className="configurator-devicesSearch"
            type="search"
            value={query}
            placeholder={t('configurator.labels.devices-search')}
            ariaLabel={t('configurator.labels.devices-search')}
            onChange={(value) => setQuery(String(value))}
          />
          <Dropdown
            className="configurator-devicesKind"
            value={kind}
            options={kinds}
            ariaLabel={t('devices.labels.filter-type')}
            onChange={(option: Option<string>) => setKind(option?.value ?? NO_SYSTEM)}
          />
        </div>
        {!!shown.length && (
          <div className="configurator-devicesListHead">
            {groupBox(
              shown.flatMap((device) => device.units.map(({ key }) => key)),
              t('configurator.labels.devices-check-all'),
              t('configurator.labels.devices-check-all'),
            )}
            {shown.length > 1 && (
              <Button
                className="configurator-devicesFold"
                size="small"
                variant="secondary"
                label={t(`configurator.buttons.${isAllFolded ? 'expand-all' : 'collapse-all'}`)}
                onClick={() => setFolded(Object.fromEntries(shown.map(({ id }) => [id, !isAllFolded])))}
              />
            )}
          </div>
        )}
        {shown.map(({ id, units: deviceUnits, skipped: curtains }) => (
          <section key={id} className="configurator-card">
            <div className="configurator-channelHead configurator-cardHead">
              <span className="configurator-channelTitle">
                {groupBox(
                  deviceUnits.map(({ key }) => key),
                  t('configurator.labels.devices-check-device', { ...UNESCAPED, title: deviceTitle(id) }),
                )}
                <h3 className="configurator-sectionTitle configurator-devicesDeviceTitle">{deviceTitle(id)}</h3>
              </span>
              <DeviceFold
                title={deviceTitle(id)}
                types={deviceUnits.flatMap((unit) => rowsOf(unit).map((row) => row.type))}
                picked={deviceUnits.filter(({ key }) => checked.includes(key)).length}
                isFolded={isFolded(id)}
                onToggle={() => setFolded({ ...folded, [id]: !isFolded(id) })}
              />
            </div>
            {!isFolded(id) && (
              <ul className="configurator-channels configurator-cardBody">
                {deviceUnits.map((unit) => {
                  const isExpanded = expanded.includes(unit.key);
                  return (
                    <li key={unit.key} className="configurator-channel">
                      <div className="configurator-channelHead">
                        <Checkbox
                          checked={checked.includes(unit.key)}
                          ariaLabel={unit.name}
                          onChange={(isOn) => check([unit.key], isOn)}
                        />
                        <Input
                          className="configurator-devicesName"
                          value={names[unit.key] ?? unit.name}
                          ariaLabel={t('configurator.labels.devices-name', { ...UNESCAPED, label: unit.name })}
                          isInvalid={checked.includes(unit.key) && isBadName(unit)}
                          maxLength={MAX_NAME_LENGTH}
                          isFullWidth
                          onChange={(value) => setNames({ ...names, [unit.key]: String(value) })}
                        />
                      </div>
                      {checked.includes(unit.key) && isBadName(unit) && (
                        <p className="configurator-devicesNameError">{nameError(unit)}</p>
                      )}
                      {checked.includes(unit.key) && (
                        <NameLength name={names[unit.key] ?? unit.name} isCounterShown={false} />
                      )}
                      {unit.choices.length > 1 && (
                        <TypeChoice
                          types={unit.choices}
                          value={typeOf(unit)}
                          ariaLabel={`${t('configurator.labels.type')}: ${unit.name}`}
                          onChange={(typeId) => setTypes({ ...types, [unit.key]: typeId })}
                        />
                      )}
                      <div className="configurator-role configurator-devicesGroup">
                        <span className="configurator-choiceLabel">{t('configurator.labels.zone')}</span>
                        <Dropdown
                          options={groupOptions}
                          value={groups[unit.key] || null}
                          placeholder={t('configurator.labels.no-zone')}
                          ariaLabel={`${t('configurator.labels.zone')}: ${unit.name}`}
                          isSearchable
                          isClearable
                          isCreatable
                          menuPortal
                          onChange={(option: Option<string>) => (
                            setGroups({ ...groups, [unit.key]: option?.value.trim() ?? '' })
                          )}
                        />
                      </div>
                      <div className="configurator-devicesControls">
                        <ul className="configurator-connectorNote configurator-devicesBinds">
                          {rowsOf(unit).flatMap(boundOf)
                            .filter((bound, at, all) => all.findIndex(({ role, topic }) => role === bound.role
                            && topic === bound.topic) === at)
                            .map((bound) => (
                              <li key={`${bound.role}:${bound.topic}`} title={bound.topic}>
                                {`${roleLabel(bound.role)} · ${bound.name} · ${bound.value}`}
                              </li>
                            ))}
                        </ul>
                        <Button
                          size="small"
                          variant="secondary"
                          icon={isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
                          label={t('configurator.buttons.channels')}
                          aria-expanded={isExpanded}
                          onClick={() => setExpanded(isExpanded
                            ? expanded.filter((key) => key !== unit.key)
                            : [...expanded, unit.key])}
                        />
                      </div>
                      {isExpanded && (
                        <UnitRoles
                          rows={rowsOf(unit)}
                          deviceId={id}
                          onBind={(at, role, value) => {
                            const key = `${unit.key}#${at}`;
                            setBinds({ ...binds, [key]: { ...binds[key], [role]: value } });
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {!isFolded(id) && !!curtains && (
              <p className="configurator-connectorNote configurator-devicesCurtains">
                {t('configurator.labels.devices-curtains', { count: curtains })}
              </p>
            )}
          </section>
        ))}
        {!shown.length && !!all.length && (
          <p className="configurator-empty">{t('common.labels.empty-search')}</p>
        )}
        <Button
          className="configurator-devicesCompose"
          size="small"
          variant="secondary"
          label={t('configurator.buttons.compose')}
          onClick={onCompose}
        />
      </div>
    </Confirm>
  );
});
