import { makeAutoObservable, runInAction } from 'mobx';
import { mbgatePath } from '@/common/paths';
import { type FormStore, makeParameterStoreFromJsonSchema } from '@/components/json-editor/forms';
import { type ConfigsStore } from '@/stores/configs';
import { type DevicesStore, type Device } from '@/stores/devices';
import { RegSpace } from './reg-space';
import type { AllRegisters, Register, RegisterType, RegisterTypeSelection } from './types';

const COIL_CONTROL_TYPES = ['switch', 'alarm', 'pushbutton'];
const DEFAULT_TCP_PORT = 502;
const ANY_HOST = ['', '*', '0.0.0.0'];

export interface PortBinding {
  isRtu: boolean;
  path?: string;
  host?: string;
  port?: number;
}

function isSameBinding(a?: PortBinding, b?: PortBinding): boolean {
  if (!a || !b || a.isRtu !== b.isRtu) {
    return false;
  }
  if (a.isRtu) {
    return !!a.path && a.path === b.path;
  }
  const isAnyHost = (host?: string) => ANY_HOST.includes(host ?? '');
  return a.port === b.port && (a.host === b.host || isAnyHost(a.host) || isAnyHost(b.host));
}

function getPortBinding(modbusStore: any): PortBinding | undefined {
  // An empty RTU path is omitted from the value, so the mode is taken from the selected form
  const form = modbusStore?.selectedForm;
  return form ? { ...form.value, isRtu: !!form.params.path } : undefined;
}

export class MbGateStore {
  public paramsStore: any = {};
  public error: string | null = null;
  #configsStore: ConfigsStore;
  #devicesStore: DevicesStore;

  constructor(configsStore: ConfigsStore, devicesStore: DevicesStore) {
    this.#configsStore = configsStore;
    this.#devicesStore = devicesStore;

    makeAutoObservable(this);
  }

  loadData() {
    this.#configsStore.getConfig(mbgatePath).then(() => {
      this.setSchemaAndData(this.#configsStore.config.schema, this.#configsStore.config.content);
    });
  }

  setSchemaAndData(schema: any, data: any) {
    this.paramsStore = makeParameterStoreFromJsonSchema(schema);
    this.paramsStore?.setValue(data);
    let keepalive = this.paramsStore.params?.['mqtt']?.params?.['keepalive'];
    keepalive.setStrict(false);
    keepalive.setDefaultText('60');
    this.paramsStore.submit();
  }

  async save() {
    try {
      await this.#configsStore.saveConfig(this.paramsStore.value);
      runInAction(() => {
        this.error = null;
        this.paramsStore.submit();
      });
    } catch (err) {
      runInAction(() => {
        this.error = err.message;
      });
    }
  }

  // Older wb-mqtt-mbgate schemas have no additional_ports
  get supportsAdditionalPorts(): boolean {
    return !!this.paramsStore.params?.['additional_ports'];
  }

  get additionalPorts(): any[] {
    return this.paramsStore.params?.['additional_ports']?.items ?? [];
  }

  createPort(): FormStore {
    const port = this.paramsStore.params['additional_ports'].makeItemFormFn();
    port.setValue(this.#getNewPortValue());
    port.submit();
    return port;
  }

  addPort(value: object = this.#getNewPortValue()): number {
    const ports = this.paramsStore.params['additional_ports'];
    ports.add();
    ports.items.at(-1).setValue(value);
    return ports.items.length - 1;
  }

  removePort(index: number) {
    this.paramsStore.params['additional_ports'].remove(index);
  }

  getConfiguredControls(registersStore = this.paramsStore.params['registers']): string[] {
    return Object.values(registersStore.value).flatMap((registerTypeArray: any) =>
      registerTypeArray.map((register: Register) => register['topic']),
    );
  }

  addControls(
    selectedControls: string[],
    registerType: RegisterTypeSelection = 'auto',
    registersStore = this.paramsStore.params['registers'],
  ) {
    if (!selectedControls?.length) {
      return;
    }
    const registers = registersStore.value;
    let newRegs: AllRegisters = {
      coils: [],
      discretes: [],
      holdings: [],
      inputs: [],
    };

    selectedControls.forEach((cellId: string) => {
      const cell = this.#devicesStore.cells.get(cellId);
      const arrayType = registerType === 'auto' ? this.#getDefaultRegisterType(cell) : registerType;

      if (arrayType === 'coils' || arrayType === 'discretes') {
        newRegs[arrayType].push(this.#makeSingleBitRegisterBinding(cellId));
      } else if (cell.type === 'text') {
        newRegs[arrayType].push(this.#makeWordRegisterBinding(cellId, 'varchar'));
      } else {
        newRegs[arrayType].push(this.#makeWordRegisterBinding(cellId, 'signed'));
      }
    });

    this.#mergeRegs(registers, newRegs, 'coils');
    this.#mergeRegs(registers, newRegs, 'discretes');
    this.#mergeRegs(registers, newRegs, 'holdings');
    this.#mergeRegs(registers, newRegs, 'inputs');

    registersStore.setValue(registers);
  }

  checkAllControlsConfigured(registersStore = this.paramsStore.params?.['registers']): boolean {
    if (!registersStore) {
      return false;
    }
    const configuredControls = this.getConfiguredControls(registersStore);
    const devices = Array.from(this.#devicesStore.filteredDevices.values());
    // The device list is empty until it is loaded
    return !!devices.length && devices.every(
      (device: Device) => Array.from(device.cells).every((cellId) => configuredControls.includes(cellId)),
    );
  }

  get isDirty() {
    return this.paramsStore.isDirty;
  }

  get allowSave() {
    return this.isDirty && !this.paramsStore.hasErrors && !this.hasPortConflicts;
  }

  // Index 0 is the main port, index i + 1 is additional port i
  get portConflicts(): number[][] {
    const bindings = this.portBindings;
    return bindings.map((binding, index) =>
      bindings.reduce<number[]>((conflicts, other, otherIndex) => {
        if (otherIndex !== index && isSameBinding(binding, other)) {
          conflicts.push(otherIndex);
        }
        return conflicts;
      }, []),
    );
  }

  // Conflicts of a port that is not added yet, numbered as in portConflicts
  getPortConflicts(port: FormStore): number[] {
    const binding = getPortBinding(port.params.modbus);
    return this.portBindings.flatMap((other, index) => (isSameBinding(binding, other) ? [index] : []));
  }

  get hasPortConflicts() {
    return this.portConflicts.some((conflicts) => conflicts.length);
  }

  // Index 0 is the main port, index i + 1 is additional port i
  get portBindings(): (PortBinding | undefined)[] {
    if (!this.paramsStore.params) {
      return [];
    }
    return [this.paramsStore.params['modbus'], ...this.additionalPorts.map((port) => port.params.modbus)]
      .map(getPortBinding);
  }

  #getNewPortValue() {
    return {
      modbus: { host: '*', port: this.#getFreeTcpPort() },
      registers: { discretes: [], coils: [], inputs: [], holdings: [] },
    };
  }

  #getFreeTcpPort(): number {
    const usedPorts = this.portBindings.filter((binding) => !binding?.isRtu).map((binding) => binding?.port);
    let port = DEFAULT_TCP_PORT;
    while (usedPorts.includes(port)) {
      port++;
    }
    return port;
  }

  #getDefaultRegisterType(cell: { type: string; readOnly: boolean }): RegisterType {
    if (COIL_CONTROL_TYPES.includes(cell.type)) {
      return cell.readOnly ? 'discretes' : 'coils';
    }
    return cell.readOnly ? 'inputs' : 'holdings';
  }

  #makeWordRegisterBinding(topic: string, format: Register['format']) {
    return {
      topic,
      enabled: true,
      unitId: 1,
      address: 1,
      format,
      size: format === 'varchar' ? 1 : 2,
      max: 0,
      scale: 1,
      byteswap: false,
      wordswap: false,
    };
  }

  #mergeRegs(registers: AllRegisters, newRegs: AllRegisters, type: string) {
    if (!newRegs[type].length) {
      return;
    }
    const regSpace = new RegSpace();
    registers[type].forEach((reg: Register) => regSpace.append(reg, false));
    newRegs[type].forEach((reg: Register) => regSpace.append(reg, true));
    registers[type] = registers[type].concat(newRegs[type]);
  }

  #makeSingleBitRegisterBinding(topic: string) {
    return { topic, enabled: true, unitId: 1, address: 1 };
  }
}
