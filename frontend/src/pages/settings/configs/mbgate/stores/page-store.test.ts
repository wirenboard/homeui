// @vitest-environment happy-dom
const { makeParamsMock } = vi.hoisted(() => ({
  makeParamsMock: vi.fn(),
}));

vi.mock('@/common/paths', () => ({ mbgatePath: '/mbgate' }));
vi.mock('@/components/json-editor/forms', () => ({
  makeParameterStoreFromJsonSchema: makeParamsMock,
}));

import { MbGateStore } from './page-store';
import type { AllRegisters, Register } from './types';

const emptyRegisters = (): AllRegisters => ({ coils: [], discretes: [], holdings: [], inputs: [] });

function makeRegistersStore(registers: AllRegisters = emptyRegisters()) {
  return { value: registers, setValue: vi.fn() };
}

// Mimics OneOfStore: the selected form has a param per binding field
function makeModbusStore(modbus?: Record<string, any>) {
  const params = Object.fromEntries(Object.entries(modbus ?? {}).map(([key, value]) => [key, { value }]));
  return { value: modbus, selectedForm: modbus ? { value: modbus, params } : undefined };
}

function makePortStore(modbus: Record<string, any>, registers: AllRegisters = emptyRegisters(), name = '') {
  return {
    params: {
      name: { value: name },
      modbus: makeModbusStore(modbus),
      registers: makeRegistersStore(registers),
    },
    setValue: vi.fn(),
  };
}

// MbGateStore makes paramsStore deeply observable, so mocks must work through `this`
// and added ports are tracked outside of the store
function makePortsStore(ports: ReturnType<typeof makePortStore>[] = []) {
  const addedPorts: ReturnType<typeof makePortStore>[] = [];
  return {
    items: ports,
    getAddedPort: (index: number) => addedPorts[index],
    add: vi.fn(function (this: any) {
      const port = makePortStore(undefined);
      addedPorts.push(port);
      this.items.push(port);
    }),
    remove: vi.fn(function (this: any, index: number) {
      this.items.splice(index, 1);
    }),
  };
}

function makeParamsStore(
  registers: AllRegisters = emptyRegisters(),
  modbus: Record<string, any> = { host: '*', port: 502 },
  additionalPorts: ReturnType<typeof makePortStore>[] = [],
) {
  return {
    value: { registers },
    params: {
      modbus: makeModbusStore(modbus),
      registers: makeRegistersStore(registers),
      additional_ports: makePortsStore(additionalPorts),
      mqtt: {
        params: {
          keepalive: { setStrict: vi.fn(), setDefaultText: vi.fn() },
        },
      },
    },
    isDirty: false,
    hasErrors: false,
    setValue: vi.fn(),
    submit: vi.fn(),
  };
}

function makeConfigsStore() {
  return {
    getConfig: vi.fn().mockResolvedValue(undefined),
    config: { schema: {}, content: {} },
    saveConfig: vi.fn().mockResolvedValue(undefined),
  };
}

function makeDevicesStore(
  cells: Record<string, { type: string; readOnly: boolean }> = {},
  filteredDevices: [string, { cells: Set<string> }][] = [],
) {
  return {
    cells: new Map(Object.entries(cells)),
    filteredDevices: new Map(filteredDevices),
  };
}

function makeReg(overrides: Partial<Register> = {}): Register {
  return { topic: 'dev/ctrl', address: 1, enabled: true, unitId: 1, ...overrides };
}

describe('MbGateStore', () => {
  let configsStore: ReturnType<typeof makeConfigsStore>;
  let devicesStore: ReturnType<typeof makeDevicesStore>;

  beforeEach(() => {
    vi.clearAllMocks();
    configsStore = makeConfigsStore();
    devicesStore = makeDevicesStore();
  });

  test('initializes with null error', () => {
    const store = new MbGateStore(configsStore as any, devicesStore as any);
    expect(store.error).toBeNull();
  });

  describe('loadData', () => {
    test('calls getConfig and sets up paramsStore', async () => {
      const ps = makeParamsStore();
      makeParamsMock.mockReturnValue(ps);
      configsStore.config = { schema: { type: 'object' }, content: { val: 1 } };

      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.loadData();

      await vi.waitFor(() => expect(makeParamsMock).toHaveBeenCalledWith({ type: 'object' }));
      expect(ps.setValue).toHaveBeenCalledWith({ val: 1 });
      expect(ps.submit).toHaveBeenCalled();
    });
  });

  describe('save', () => {
    test('saves and clears error on success', async () => {
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      await store.save();

      expect(configsStore.saveConfig).toHaveBeenCalledWith(ps.value);
      expect(store.error).toBeNull();
      expect(ps.submit).toHaveBeenCalled();
    });

    test('sets error on failure', async () => {
      configsStore.saveConfig.mockRejectedValue(new Error('save failed'));
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore();

      await store.save();

      expect(store.error).toBe('save failed');
    });
  });

  describe('getConfiguredControls', () => {
    test('returns topics from all register types', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore({
        coils: [makeReg({ topic: '/a' })],
        discretes: [makeReg({ topic: '/b' })],
        holdings: [],
        inputs: [makeReg({ topic: '/c' })],
      });
      expect(store.getConfiguredControls()).toEqual(['/a', '/b', '/c']);
    });

    test('returns empty array when no registers', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore();
      expect(store.getConfiguredControls()).toEqual([]);
    });
  });

  describe('addControls', () => {
    test('does nothing for empty array', () => {
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;
      store.addControls([]);
      expect(ps.params.registers.setValue).not.toHaveBeenCalled();
    });

    test('adds switch type as coil', () => {
      devicesStore = makeDevicesStore({ 'dev/sw': { type: 'switch', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/sw']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.coils).toHaveLength(1);
      expect(regs.coils[0].topic).toBe('dev/sw');
    });

    test('adds pushbutton type as coil', () => {
      devicesStore = makeDevicesStore({ 'dev/pb': { type: 'pushbutton', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/pb']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.coils).toHaveLength(1);
    });

    test('adds readOnly switch as discrete', () => {
      devicesStore = makeDevicesStore({ 'dev/sw': { type: 'switch', readOnly: true } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/sw']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.discretes).toHaveLength(1);
      expect(regs.coils).toHaveLength(0);
    });

    test('adds numeric type as holding with signed format', () => {
      devicesStore = makeDevicesStore({ 'dev/t': { type: 'temperature', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/t']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.holdings).toHaveLength(1);
      expect(regs.holdings[0].format).toBe('signed');
      expect(regs.holdings[0].size).toBe(2);
    });

    test('adds readOnly numeric as input', () => {
      devicesStore = makeDevicesStore({ 'dev/t': { type: 'temperature', readOnly: true } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/t']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.inputs).toHaveLength(1);
      expect(regs.holdings).toHaveLength(0);
    });

    test('adds text type with varchar format', () => {
      devicesStore = makeDevicesStore({ 'dev/txt': { type: 'text', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/txt']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.holdings).toHaveLength(1);
      expect(regs.holdings[0].format).toBe('varchar');
      expect(regs.holdings[0].size).toBe(1);
    });

    test('adds writable numeric as input when register type is forced', () => {
      devicesStore = makeDevicesStore({ 'dev/t': { type: 'temperature', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/t'], 'inputs');

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.inputs).toHaveLength(1);
      expect(regs.inputs[0].format).toBe('signed');
      expect(regs.holdings).toHaveLength(0);
    });

    test('adds text as varchar holding when register type is forced', () => {
      devicesStore = makeDevicesStore({ 'dev/txt': { type: 'text', readOnly: true } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/txt'], 'holdings');

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.holdings).toHaveLength(1);
      expect(regs.holdings[0].format).toBe('varchar');
      expect(regs.inputs).toHaveLength(0);
    });

    test('adds numeric as single-bit discrete when register type is forced', () => {
      devicesStore = makeDevicesStore({ 'dev/t': { type: 'value', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/t'], 'discretes');

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.discretes).toHaveLength(1);
      expect(regs.discretes[0].topic).toBe('dev/t');
      expect(regs.discretes[0].format).toBeUndefined();
      expect(regs.holdings).toHaveLength(0);
    });

    test('adds switch as input when register type is forced', () => {
      devicesStore = makeDevicesStore({ 'dev/sw': { type: 'switch', readOnly: false } });
      const ps = makeParamsStore();
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/sw'], 'inputs');

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.inputs).toHaveLength(1);
      expect(regs.coils).toHaveLength(0);
    });

    test('merges with existing registers', () => {
      devicesStore = makeDevicesStore({ 'dev/new': { type: 'switch', readOnly: false } });
      const existing = makeReg({ topic: 'dev/old', address: 10, unitId: 3 });
      const ps = makeParamsStore({
        coils: [existing], discretes: [], holdings: [], inputs: [],
      });
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/new']);

      const regs = ps.params.registers.setValue.mock.calls[0][0];
      expect(regs.coils).toHaveLength(2);
      expect(regs.coils[0]).toEqual(existing);
      expect(regs.coils[1].topic).toBe('dev/new');
    });
  });

  describe('checkAllControlsConfigured', () => {
    test('returns false when no params', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = { value: null };
      expect(store.checkAllControlsConfigured()).toBe(false);
    });

    test('checks controls of the given port only', () => {
      devicesStore = makeDevicesStore({}, [
        ['dev1', { cells: new Set(['dev1/c1']) }],
      ]);
      const port = makePortStore({ host: '*', port: 503 });
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore(
        { ...emptyRegisters(), coils: [makeReg({ topic: 'dev1/c1' })] },
        { host: '*', port: 502 },
        [port],
      );
      expect(store.checkAllControlsConfigured()).toBe(true);
      expect(store.checkAllControlsConfigured(port.params.registers)).toBe(false);
    });

    test('returns false until devices are loaded', () => {
      devicesStore = makeDevicesStore({}, []);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore(emptyRegisters());
      expect(store.checkAllControlsConfigured()).toBe(false);
    });

    test('returns true when all cells configured', () => {
      devicesStore = makeDevicesStore({}, [
        ['dev1', { cells: new Set(['dev1/c1']) }],
      ]);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore({
        coils: [makeReg({ topic: 'dev1/c1' })],
        discretes: [], holdings: [], inputs: [],
      });
      expect(store.checkAllControlsConfigured()).toBe(true);
    });

    test('returns false when some cells not configured', () => {
      devicesStore = makeDevicesStore({}, [
        ['dev1', { cells: new Set(['dev1/c1', 'dev1/c2']) }],
      ]);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore({
        coils: [makeReg({ topic: 'dev1/c1' })],
        discretes: [], holdings: [], inputs: [],
      });
      expect(store.checkAllControlsConfigured()).toBe(false);
    });
  });

  describe('computed', () => {
    test('isDirty delegates to paramsStore', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore();
      expect(store.isDirty).toBe(false);
      store.paramsStore = { ...makeParamsStore(), isDirty: true };
      expect(store.isDirty).toBe(true);
    });

    test('allowSave requires isDirty and no errors', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore();
      expect(store.allowSave).toBe(false);

      store.paramsStore = { ...makeParamsStore(), isDirty: true };
      expect(store.allowSave).toBe(true);

      store.paramsStore = { ...makeParamsStore(), isDirty: true, hasErrors: true };
      expect(store.allowSave).toBe(false);
    });

    test('allowSave is false when ports conflict', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = {
        ...makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [makePortStore({ host: '*', port: 502 })]),
        isDirty: true,
      };
      expect(store.allowSave).toBe(false);
    });
  });

  describe('additional ports', () => {
    test('additionalPorts is empty without params', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      expect(store.additionalPorts).toEqual([]);
    });

    test('addPort appends TCP port with first free number', () => {
      const ps = makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [makePortStore({ host: '*', port: 503 })]);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      expect(store.addPort()).toBe(1);

      expect(ps.params.additional_ports.add).toHaveBeenCalled();
      expect(ps.params.additional_ports.getAddedPort(0).setValue).toHaveBeenCalledWith({
        modbus: { host: '*', port: 504 },
        registers: emptyRegisters(),
      });
    });

    test('addPort uses default port when main port is RTU', () => {
      const ps = makeParamsStore(emptyRegisters(), { path: '/dev/ttyRS485-1' });
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addPort();

      expect(ps.params.additional_ports.getAddedPort(0).setValue).toHaveBeenCalledWith(
        expect.objectContaining({ modbus: { host: '*', port: 502 } }),
      );
    });

    test('createPort makes a draft with the first free TCP port without adding it', () => {
      const ps = makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [makePortStore({ host: '*', port: 503 })]);
      const draft = { setValue: vi.fn(), submit: vi.fn() };
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;
      store.paramsStore.params.additional_ports.makeItemFormFn = () => draft;

      store.createPort();

      expect(draft.setValue).toHaveBeenCalledWith({
        modbus: { host: '*', port: 504 },
        registers: emptyRegisters(),
      });
      expect(draft.submit).toHaveBeenCalled();
      expect(store.additionalPorts).toHaveLength(1);
    });

    test('addPort appends a port with the given value', () => {
      const ps = makeParamsStore();
      const value = { name: 'SCADA', modbus: { host: '*', port: 1502 }, registers: emptyRegisters() };
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      expect(store.addPort(value)).toBe(0);
      expect(ps.params.additional_ports.getAddedPort(0).setValue).toHaveBeenCalledWith(value);
    });

    test('removePort removes port by index', () => {
      const ps = makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [
        makePortStore({ host: '*', port: 503 }),
        makePortStore({ host: '*', port: 504 }),
      ]);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.removePort(0);

      expect(ps.params.additional_ports.remove).toHaveBeenCalledWith(0);
      expect(store.additionalPorts).toHaveLength(1);
    });

    test('addControls adds registers to the given port only', () => {
      devicesStore = makeDevicesStore({ 'dev/sw': { type: 'switch', readOnly: false } });
      const port = makePortStore({ host: '*', port: 503 });
      const ps = makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [port]);
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = ps;

      store.addControls(['dev/sw'], 'auto', port.params.registers);

      expect(ps.params.registers.setValue).not.toHaveBeenCalled();
      const regs = port.params.registers.setValue.mock.calls[0][0];
      expect(regs.coils).toHaveLength(1);
      expect(regs.coils[0].topic).toBe('dev/sw');
    });

    test('getConfiguredControls returns topics of the given port', () => {
      const port = makePortStore({ host: '*', port: 503 }, { ...emptyRegisters(), inputs: [makeReg({ topic: '/p' })] });
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore(
        { ...emptyRegisters(), coils: [makeReg({ topic: '/m' })] },
        { host: '*', port: 502 },
        [port],
      );
      expect(store.getConfiguredControls()).toEqual(['/m']);
      expect(store.getConfiguredControls(port.params.registers)).toEqual(['/p']);
    });
  });

  describe('portConflicts', () => {
    function conflictsFor(main: Record<string, any>, ...additional: Record<string, any>[]) {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore(emptyRegisters(), main, additional.map((modbus) => makePortStore(modbus)));
      return store.portConflicts;
    }

    test('no conflicts for different TCP ports', () => {
      expect(conflictsFor({ host: '*', port: 502 }, { host: '*', port: 503 })).toEqual([[], []]);
    });

    test('same TCP port on any host conflicts', () => {
      expect(conflictsFor({ host: '*', port: 502 }, { host: '192.168.1.10', port: 502 })).toEqual([[1], [0]]);
    });

    test('same TCP port on different specific hosts does not conflict', () => {
      expect(conflictsFor({ host: '10.0.0.1', port: 502 }, { host: '10.0.0.2', port: 502 })).toEqual([[], []]);
    });

    test('same RTU device conflicts', () => {
      expect(conflictsFor(
        { path: '/dev/ttyRS485-1' },
        { path: '/dev/ttyRS485-2' },
        { path: '/dev/ttyRS485-1' },
      )).toEqual([[2], [], [0]]);
    });

    test('TCP and RTU ports do not conflict', () => {
      expect(conflictsFor({ host: '*', port: 502 }, { path: '/dev/ttyRS485-1' })).toEqual([[], []]);
    });

    test('RTU ports without device do not conflict', () => {
      expect(conflictsFor({ path: undefined }, { path: undefined })).toEqual([[], []]);
    });
  });

  test.each([
    { title: 'TCP port of the main port', modbus: { host: '10.0.0.1', port: 502 }, expected: [0] },
    { title: 'RTU device of an additional port', modbus: { path: '/dev/ttyRS485-1' }, expected: [1] },
    { title: 'free TCP port', modbus: { host: '*', port: 503 }, expected: [] },
  ])('getPortConflicts of a port that is not added yet: $title', ({ modbus, expected }) => {
    const store = new MbGateStore(configsStore as any, devicesStore as any);
    store.paramsStore = makeParamsStore(emptyRegisters(), { host: '*', port: 502 }, [
      makePortStore({ path: '/dev/ttyRS485-1' }),
    ]);

    expect(store.getPortConflicts(makePortStore(modbus) as any)).toEqual(expected);
  });

  describe('portBindings', () => {
    test('RTU port without device is still RTU', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      store.paramsStore = makeParamsStore(emptyRegisters(), { path: undefined, baud_rate: 9600 });
      expect(store.portBindings[0]).toEqual({ isRtu: true, path: undefined, baud_rate: 9600 });
    });

    test('supportsAdditionalPorts is false for schema without additional_ports', () => {
      const store = new MbGateStore(configsStore as any, devicesStore as any);
      const ps = makeParamsStore();
      delete ps.params.additional_ports;
      store.paramsStore = ps;
      expect(store.supportsAdditionalPorts).toBe(false);
      expect(store.additionalPorts).toEqual([]);
    });
  });
});
