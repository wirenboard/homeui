import {
  CHANNEL_CLASSES, primaryRole, rebind, recipeRows, recipeSplit, typeRoles, type NewDeviceRow, type RecipeFit,
  type RoleId, type SerialDevice,
} from '@/stores/device-configurator';
import { devicesStore, type Cell } from '@/stores/devices';
import type { ControllerUnit } from './types';
import { classifyCell, defaultName, deviceTitle, recipeRowName } from './utils';

export const fits = (cell: Cell, role: RoleId) => CHANNEL_CLASSES[classifyCell(cell).cls].fits.includes(role);

export const recipeUnits = (
  id: string,
  cells: Cell[],
  used: Set<string>,
  serial: SerialDevice | undefined,
  channelLabel: (_index: number) => string,
): ControllerUnit[] | null => {
  const isFit: RecipeFit = (controlId, role) => fits(cells.find((cell) => cell.controlId === controlId), role);
  const found = recipeRows(id, cells.map((cell) => cell.controlId), used, isFit, serial);
  if (!found) {
    return null;
  }
  const split = recipeSplit(id, serial);
  const units: ControllerUnit[] = [];
  found.forEach((item, at) => {
    const cell = cells.find(({ id: cellId }) => cellId === item.row.bind[primaryRole(item.row.type)]);
    const row: NewDeviceRow = {
      ...item.row,
      name: item.byControl ? cell.name : recipeRowName(item),
    };
    const choices = CHANNEL_CLASSES[classifyCell(cell).cls].types;
    const key = split === 'index' ? `${id}#${item.index}` : `${id}#row${at}`;
    if (split || !units.length) {
      units.push({
        key: split ? key : id,
        name: split ? (split === 'index' ? channelLabel(item.index) : row.name) : deviceTitle(id),
        rows: [row],
        choices: split && choices.includes(row.type) ? choices : [],
        suggest: item.suggest,
      });
    } else {
      units[0].rows.push(row);
    }
  });
  return units;
};

export const plainRow = (cell: Cell, battery?: string, chosenType?: string): NewDeviceRow => {
  const { cls } = classifyCell(cell);
  const type = chosenType ?? CHANNEL_CLASSES[cls].types[0];
  const takesBattery = battery && typeRoles(type).includes('battery');
  return {
    type,
    name: defaultName(type, cell, cls),
    bind: { [primaryRole(type, cls)]: cell.id, ...(takesBattery ? { battery } : {}) },
  };
};

// Without a recipe: each output is a device, all sensors form one.
// A switch with level channels counts as one lamp.
export const plainUnits = (id: string, cells: Cell[], used: Set<string>): ControllerUnit[] => {
  const free = cells.filter((cell) => !used.has(cell.id));
  const ofClass = (cls: string) => free.filter((cell) => classifyCell(cell).cls === cls);
  const battery = ofClass('battery')[0]?.id;
  const switches = ofClass('bin_rw');
  const levels = ofClass('level');
  const units: ControllerUnit[] = [];
  const unit = (key: string, rows: NewDeviceRow[], name: string, choices: string[] = []) => units.push({
    key, name, rows, choices,
  });
  const taken: string[] = [];

  if (switches.length === 1 && levels.length) {
    const [onOff] = switches;
    const temperature = levels.find((cell) => /temp/i.test(cell.controlId));
    const brightness = levels.find((cell) => cell !== temperature);
    const color = ofClass('color')[0];
    const bind = Object.fromEntries(Object.entries({
      on_off: onOff.id, brightness: brightness?.id, color_temperature: temperature?.id, color: color?.id,
    }).filter(([, key]) => key));
    taken.push(...Object.values(bind));
    unit(`${id}#light`, [{ type: 'light', name: onOff.name, bind }], deviceTitle(id));
  }
  [...switches, ...levels].filter((cell) => !taken.includes(cell.id)).forEach((cell) => {
    taken.push(cell.id);
    unit(`${id}#${cell.controlId}`, [plainRow(cell)], cell.name, CHANNEL_CLASSES[classifyCell(cell).cls].types);
  });
  const sensors = free
    .filter((cell) => !taken.includes(cell.id) && CHANNEL_CLASSES[classifyCell(cell).cls].types.length)
    .map((cell) => plainRow(cell, battery));
  if (sensors.length) {
    const only = sensors.length === 1 && free.find((cell) => cell.id === Object.values(sensors[0].bind)[0]);
    unit(`${id}#sensors`, sensors, deviceTitle(id), only ? CHANNEL_CLASSES[classifyCell(only).cls].types : []);
  }
  return units.length === 1 ? [{ ...units[0], name: deviceTitle(id) }] : units;
};

export const retype = (row: NewDeviceRow, type: string): NewDeviceRow => {
  const main = devicesStore.cells.get(row.bind[typeRoles(row.type).find((role) => row.bind[role])]);
  const role = primaryRole(type, main ? classifyCell(main).cls : undefined);
  return { ...row, type, bind: rebind(row.bind, row.type, type, role) };
};
