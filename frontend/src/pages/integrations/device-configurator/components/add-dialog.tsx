import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import ArrowLeftIcon from '@/assets/icons/arrow-left.svg';
import CloseIcon from '@/assets/icons/close.svg';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { Confirm } from '@/components/confirm';
import { Icon, IconSize } from '@/components/icon';
import { Input } from '@/components/input';
import {
  CHANNEL_CLASSES, configuratorStore, MAX_PARTS, splitKey, type NewDeviceRow,
} from '@/stores/device-configurator';
import type { Cell } from '@/stores/devices';
import type { AddDialogProps, PickedChannel } from '../types';
import { plainRow } from '../units';
import {
  classifyCell, deviceControls, deviceTitle, formatValue, isSystemDevice, isVirtualDevice, listDevices,
  TYPE_ICONS, typeName, UNESCAPED, whyText,
} from '../utils';
import { TypeChoice } from './type-choice';
import { TypeTiles } from './type-tiles';
import { UnsupportedChannels } from './unsupported-channels';

export const AddDialog = observer(({
  isOpened, onClose, target, isEmpty, onAdded,
}: AddDialogProps) => {
  const { t } = useTranslation();
  const used = configuratorStore.usedKeys;
  const suitableControls = (id: string) =>
    deviceControls(id).filter((cell) => CHANNEL_CLASSES[classifyCell(cell).cls].types.length);
  const hasFree = (id: string) => suitableControls(id).some((cell) => !used.has(cell.id));
  const targetDevice = () => {
    const bound = target?.rows.flatMap((row) => Object.values(row.bind).map((key) => splitKey(key)[0])) ?? [];
    return listDevices(true).find((id) => bound.includes(id) && hasFree(id));
  };
  const [isTilesShown, setIsTilesShown] = useState(!!isEmpty);
  const [showSystem, setShowSystem] = useState(() => isSystemDevice(targetDevice()));
  const [deviceId, setDeviceId] = useState<string | null>(
    () => targetDevice() ?? listDevices(false).find(hasFree) ?? listDevices(false)[0] ?? null,
  );
  // Phone layout: true when the channels step is open.
  const [isChannelsStep, setIsChannelsStep] = useState(false);
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [picked, setPicked] = useState<Record<string, PickedChannel>>({});
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();

  // A matching device shows all its channels, otherwise only channels matching by name, id or topic.
  const isDeviceFound = (id: string) => !needle || `${deviceTitle(id)} ${id}`.toLowerCase().includes(needle);
  const isCellFound = (cell: Cell) => [cell.name, cell.id, `/devices/${splitKey(cell.id).join('/controls/')}`]
    .some((text) => String(text).toLowerCase().includes(needle));
  const foundCells = (id: string) => deviceControls(id).filter((cell) => isDeviceFound(id) || isCellFound(cell));

  const allDevices = listDevices(showSystem).filter((id) => foundCells(id).length);
  const devices = [...allDevices.filter(hasFree), ...allDevices.filter((id) => !hasFree(id))];
  const systemCount = listDevices(true).filter(isSystemDevice).length;
  const current = deviceId && devices.includes(deviceId) ? deviceId : (needle && devices[0]) || null;

  const channelsOf = (id: string) => deviceControls(id).map((cell) => {
    const classification = classifyCell(cell);
    const { types } = CHANNEL_CLASSES[classification.cls];
    const isUsed = used.has(cell.id);
    const choice: PickedChannel = isUsed
      ? { checked: true, type: '' }
      : picked[cell.id] ?? { checked: false, type: '' };
    return {
      cell, classification, types, choice, isUsed,
    };
  });

  const channels = current
    ? channelsOf(current).filter(({ cell }) => isDeviceFound(current) || isCellFound(cell))
    : [];
  const typed = channels.filter((channel) => channel.types.length);
  const unsupported = channels.filter((channel) => !channel.types.length);
  const pickedDevices = Array.from(new Set(Object.keys(picked).map((key) => splitKey(key)[0])));
  const chosen = pickedDevices.flatMap((id) => channelsOf(id)
    .filter((channel) => channel.types.length && !channel.isUsed && channel.choice.checked)
    .map((channel) => ({ ...channel, deviceId: id })));
  const partsCount = (target?.rows.length ?? 0) + chosen.length;
  const isDeviceOverLimit = partsCount > MAX_PARTS;
  const pickedCount = (id: string) => chosen.filter((channel) => channel.deviceId === id).length;

  const check = (types: string[]): PickedChannel => ({ checked: true, type: types[0] });

  const pick = (key: string, choice: PickedChannel) => setPicked({ ...picked, [key]: choice });

  const free = typed.filter(({ isUsed }) => !isUsed);

  const pickAll = () => setPicked({
    ...picked,
    ...Object.fromEntries(free
      .filter(({ choice }) => !choice.checked)
      .map(({ cell, types }) => [cell.id, check(types)])),
  });

  const pickNone = () => setPicked(Object.fromEntries(
    Object.entries(picked).filter(([key]) => !free.some(({ cell }) => cell.id === key)),
  ));

  const isAllPicked = !!free.length && free.every(({ choice }) => choice.checked);

  const add = (name: string, rows: NewDeviceRow[]) => {
    if (target) {
      configuratorStore.addRows(target, rows);
    } else {
      onAdded?.(configuratorStore.addDevice(name, rows));
    }
    onClose();
  };

  const addChosen = () => {
    const rows = chosen.map(({ cell, choice, deviceId }) => plainRow(
      cell,
      channelsOf(deviceId).find((channel) => channel.classification.cls === 'battery')?.cell.id,
      choice.type,
    ));
    const sources = Array.from(new Set(chosen.map((channel) => channel.deviceId)));
    add(sources.length === 1 ? deviceTitle(sources[0]) : t('configurator.labels.new-device'), rows);
  };

  const addEmpty = (typeId: string) => {
    if (target && !target.name.trim()) {
      configuratorStore.setName(target, typeName(typeId));
    }
    add(typeName(typeId), [{ type: typeId, name: typeName(typeId), bind: {} }]);
  };

  const deviceHint = (id: string) => {
    const suitable = suitableControls(id);
    const usedCount = suitable.filter((cell) => used.has(cell.id)).length;
    let kind = '';
    if (isSystemDevice(id)) {
      kind = t('configurator.labels.service-device');
    } else if (isVirtualDevice(id)) {
      kind = t('configurator.labels.virtual-device');
    }
    const found = isDeviceFound(id) ? 0 : foundCells(id).length;
    let count = usedCount
      ? t('configurator.labels.suitable-used', { ...UNESCAPED, count: suitable.length, used: usedCount })
      : t('configurator.labels.suitable', { ...UNESCAPED, count: suitable.length });
    if (found) {
      count = t('configurator.labels.found-count', { ...UNESCAPED, count: found });
    }
    const pickedHere = pickedCount(id);
    const pickedText = pickedHere ? t('configurator.labels.picked-count', { ...UNESCAPED, count: pickedHere }) : '';
    return [id, kind, count, pickedText].filter(Boolean).join(' · ');
  };

  return (
    <Confirm
      isOpened={isOpened}
      heading={t(target ? 'configurator.labels.add-parts-title' : 'configurator.labels.add-title')}
      width={960}
      closeCallback={onClose}
      footerActions={(
        <>
          <Button variant="secondary" label={t('modal.labels.cancel')} onClick={onClose} />
          {isTilesShown && target && (
            <Button
              variant="secondary"
              label={t('configurator.buttons.to-controller-devices')}
              onClick={() => setIsTilesShown(false)}
            />
          )}
          {!isTilesShown && (
            <>
              {target && (
                <Button
                  variant="secondary"
                  label={t('configurator.buttons.empty-part')}
                  onClick={() => setIsTilesShown(true)}
                />
              )}
              <Button
                label={t(target ? 'configurator.buttons.add-parts' : 'configurator.buttons.add-device')}
                disabled={!chosen.length || isDeviceOverLimit || !chosen.every((channel) => channel.choice.type)}
                onClick={addChosen}
              />
            </>
          )}
        </>
      )}
    >
      {isTilesShown ? (
        <div className="configurator-addNew">
          <p>{t(target ? 'configurator.labels.choose-type' : 'configurator.labels.empty-hint')}</p>
          <TypeTiles onPick={addEmpty} />
        </div>
      ) : (
        <>
          {(!isMobile || !isChannelsStep) && (
            <div className="configurator-addSearch">
              <Input
                type="search"
                value={query}
                placeholder={t('configurator.labels.add-search')}
                ariaLabel={t('configurator.labels.add-search')}
                isFullWidth
                onChange={(value) => setQuery(String(value))}
              />
            </div>
          )}
          <div className="configurator-addLayout">
            {(!isMobile || !isChannelsStep) && (
              <section className="configurator-addDevices">
                <h3 className="configurator-sectionTitle">{t('configurator.labels.controller-devices')}</h3>
                <ul className="configurator-listItems">
                  {devices.map((id) => (
                    <li key={id}>
                      <button
                        type="button"
                        className={classNames('configurator-listItem', {
                          'configurator-listItemSelected': id === current,
                        })}
                        aria-pressed={id === current}
                        onClick={() => {
                          setDeviceId(id);
                          setIsChannelsStep(true);
                        }}
                      >
                        <span className="configurator-listText">
                          <span className="configurator-listTitle">{deviceTitle(id)}</span>
                          <span>{deviceHint(id)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {!devices.length && (
                  <p className="configurator-empty">
                    {needle ? t('common.labels.empty-search') : t('configurator.labels.no-controller-devices')}
                  </p>
                )}
                <Checkbox
                  checked={showSystem}
                  title={t('configurator.labels.show-service', { ...UNESCAPED, count: systemCount })}
                  onChange={setShowSystem}
                />
              </section>
            )}

            {(!isMobile || isChannelsStep) && (
              <section className="configurator-addChannels">
                {isMobile && (
                  <Button
                    className="configurator-addBack"
                    size="small"
                    variant="secondary"
                    icon={ArrowLeftIcon}
                    label={t('configurator.buttons.to-controller-devices')}
                    onClick={() => setIsChannelsStep(false)}
                  />
                )}
                {current ? (
                  <>
                    <h3 className="configurator-sectionTitle">{`${deviceTitle(current)} (${current})`}</h3>
                    <p>{t('configurator.labels.add-hint')}</p>
                    <div className="configurator-addAll">
                      <Checkbox
                        checked={isAllPicked}
                        indeterminate={!isAllPicked && free.some(({ choice }) => choice.checked)}
                        title={t('configurator.labels.all-channels')}
                        ariaLabel={t('configurator.labels.all-channels')}
                        isDisabled={!free.length}
                        onChange={() => (isAllPicked ? pickNone() : pickAll())}
                      />
                    </div>
                    <ul className="configurator-channels">
                      {typed.map(({
                        cell, types, choice, isUsed,
                      }) => (
                        <li key={cell.controlId} className="configurator-channel">
                          <div className="configurator-channelHead">
                            <Checkbox
                              checked={choice.checked}
                              title={`${cell.name} [${cell.id}]`}
                              ariaLabel={t('configurator.labels.pick-channel', { ...UNESCAPED, name: cell.name })}
                              isDisabled={isUsed}
                              onChange={(checked) => pick(
                                cell.id,
                                checked ? check(types) : { checked: false, type: '' },
                              )}
                            />
                            <span>
                              {isUsed ? t('configurator.labels.already-used') : (
                                <>
                                  {t('configurator.labels.value', { ...UNESCAPED, value: formatValue(cell) })}
                                </>
                              )}
                            </span>
                          </div>
                          {!isUsed && (
                            <TypeChoice
                              types={types}
                              value={choice.type}
                              ariaLabel={`${t('configurator.labels.type')}: ${cell.name}`}
                              onChange={(typeId) => pick(cell.id, { checked: true, type: typeId })}
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                    <UnsupportedChannels
                      items={unsupported.map(({ cell, classification }) => ({
                        id: cell.controlId, name: `${cell.name} [${cell.id}]`, reason: whyText(classification),
                      }))}
                    />
                  </>
                ) : (
                  <p>{needle ? t('common.labels.empty-search') : t('configurator.labels.no-controller-devices')}</p>
                )}
              </section>
            )}
          </div>
        </>
      )}
      {current && !isTilesShown && (
        <section className="configurator-picked">
          <p className="configurator-pickedSummary">
            {t('configurator.labels.selected-count', { ...UNESCAPED, count: chosen.length })}
          </p>
          {isDeviceOverLimit && (
            <Alert variant="danger" size="small" className="configurator-alertInline">
              {t('configurator.labels.pick-over-limit', { count: partsCount, max: MAX_PARTS })}
            </Alert>
          )}
          {!!chosen.length && (
            <ul className="configurator-pickedItems" aria-label={t('configurator.labels.picked-channels')}>
              {chosen.map(({ cell, deviceId, choice }) => {
                const TypeIcon = TYPE_ICONS[choice.type];
                return (
                  <li key={cell.id} className="configurator-pickedItem" title={typeName(choice.type)}>
                    {TypeIcon && <Icon icon={TypeIcon} />}
                    {`${cell.name} · ${deviceTitle(deviceId)}`}
                    <button
                      type="button"
                      className="configurator-pickedRemove"
                      aria-label={t('configurator.labels.unpick', { ...UNESCAPED, name: cell.name })}
                      onClick={() => pick(cell.id, { checked: false, type: '' })}
                    >
                      <Icon icon={CloseIcon} size={IconSize.Small} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </Confirm>
  );
});
