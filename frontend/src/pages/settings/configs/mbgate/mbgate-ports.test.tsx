// @vitest-environment happy-dom
import { act, fireEvent, render, screen, within } from '@/test/render';
import MbGatePage from './mbgate';

const { media, configsStoreMock, devicesStoreMock } = vi.hoisted(() => ({
  media: { isWide: true },
  configsStoreMock: {
    config: { schema: {}, content: {} },
    getConfig: vi.fn().mockResolvedValue(undefined),
    saveConfig: vi.fn().mockResolvedValue(undefined),
  },
  devicesStoreMock: { cells: new Map(), filteredDevices: new Map() },
}));

vi.mock('react-responsive', () => ({
  useMediaQuery: ({ minWidth }: { minWidth?: number }) => (minWidth ? media.isWide : !media.isWide),
}));
vi.mock('@/stores/auth', () => import('@/test/mocks/auth-store'));
vi.mock('@/stores/configs', () => ({ configsStore: configsStoreMock }));
vi.mock('@/stores/devices', () => ({ devicesStore: devicesStoreMock }));
vi.mock('@/utils/prevent-page-leave', () => ({ usePreventLeavePage: () => ({ setIsDirty: vi.fn() }) }));
vi.mock('./components/select-controls', () => ({ SelectControls: () => null }));
vi.mock('@/layouts/page', () => ({
  PageLayout: ({ children, actions }: any) => (
    <>
      <header>{actions}</header>
      {children}
    </>
  ),
}));

const registersSchema = {
  type: 'object',
  title: 'Registers',
  properties: {
    coils: {
      type: 'array',
      title: 'Coils',
      items: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean', title: 'Enabled' },
          topic: { type: 'string', title: 'Channel' },
          unitId: { type: 'integer', title: 'Unit ID' },
          address: { type: 'integer', title: 'Address' },
        },
      },
    },
  },
};

const modbusSchema = {
  title: 'Mode',
  oneOf: [
    {
      type: 'object',
      title: 'TCP',
      properties: {
        host: { type: 'string', title: 'Host', default: '*', propertyOrder: 1 },
        port: { type: 'integer', title: 'TCP port', minimum: 1, maximum: 65535, default: 502, propertyOrder: 2 },
      },
      required: ['host', 'port'],
    },
    {
      type: 'object',
      title: 'RTU',
      properties: {
        path: { type: 'string', title: 'Path', minLength: 1, propertyOrder: 1 },
        baud_rate: { type: 'integer', title: 'Baud rate', enum: [9600, 115200], default: 9600, propertyOrder: 2 },
        parity: { type: 'string', title: 'Parity', enum: ['N', 'E', 'O'], default: 'N', propertyOrder: 3 },
        data_bits: { type: 'integer', title: 'Data bits', enum: [7, 8], default: 8, propertyOrder: 4 },
        stop_bits: { type: 'integer', title: 'Stop bits', enum: [1, 2], default: 1, propertyOrder: 5 },
      },
      required: ['path'],
    },
  ],
};

const schema = {
  type: 'object',
  properties: {
    modbus: modbusSchema,
    registers: registersSchema,
    debug: { type: 'boolean', title: 'Debug' },
    mqtt: {
      type: 'object',
      title: 'MQTT',
      properties: { keepalive: { type: 'integer', title: 'Keep-alive', default: 60 } },
    },
    additional_ports: {
      type: 'array',
      title: 'Additional ports',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Port name' },
          modbus: modbusSchema,
          registers: registersSchema,
        },
      },
    },
  },
};

const makePort = (name: string, modbus: object) => ({ name, modbus, registers: { coils: [] } });
const secondPort = makePort('Second', { host: '*', port: 503 });

async function renderPage(additionalPorts: object[] = [], content = {}) {
  configsStoreMock.config = {
    schema,
    content: {
      modbus: { host: '*', port: 502 },
      registers: { coils: [] },
      debug: false,
      mqtt: {},
      additional_ports: additionalPorts,
      ...content,
    },
  };
  await act(async () => {
    render(<MbGatePage />);
  });
}

const getTabs = () => screen.getAllByRole('tab', { hidden: true }).map((tab) => tab.textContent);
const clickButton = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const clickInDrawer = (name: string) =>
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const setField = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const getAddButton = () =>
  within(screen.getByRole('dialog')).getByRole('button', { name: 'mbgate.buttons.add-port' });

function selectMode(mode: string) {
  fireEvent.keyDown(within(screen.getByRole('dialog')).getAllByRole('combobox')[0], { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name: mode }));
}

async function save() {
  await act(async () => {
    clickButton('mbgate.buttons.save');
  });
  return configsStoreMock.saveConfig.mock.lastCall[0];
}

describe('MbGatePage ports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    media.isWide = true;
    devicesStoreMock.filteredDevices = new Map();
  });

  describe('new port', () => {
    test('is added with the entered settings only after confirmation', async () => {
      await renderPage([secondPort]);

      clickButton('mbgate.buttons.add-port');
      setField('Port name', 'SCADA');
      expect(getTabs()).toHaveLength(3);
      expect(screen.getByLabelText('TCP port')).toHaveValue('504');

      clickInDrawer('mbgate.buttons.add-port');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('SCADATCP *:504');
      expect((await save()).additional_ports).toEqual([
        secondPort,
        makePort('SCADA', { host: '*', port: 504 }),
      ]);
    });

    test('is not added when cancelled', async () => {
      await renderPage();

      clickButton('mbgate.buttons.add-port');
      setField('Port name', 'SCADA');
      clickInDrawer('modal.labels.cancel');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(getTabs()).toHaveLength(2);
      expect(screen.getByRole('button', { name: 'mbgate.buttons.save' })).toBeDisabled();
    });

    test('is discarded with Escape without a question only while it is untouched', async () => {
      await renderPage();

      clickButton('mbgate.buttons.add-port');
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      clickButton('mbgate.buttons.add-port');
      setField('Port name', 'SCADA');
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

      expect(screen.getAllByRole('dialog')).toHaveLength(2);
      expect(screen.getByLabelText('Port name')).toHaveValue('SCADA');
    });

    test('can not be added with the settings of another port', async () => {
      await renderPage();

      clickButton('mbgate.buttons.add-port');
      expect(getAddButton()).toBeEnabled();
      setField('TCP port', '502');

      expect(screen.getByRole('alert')).toHaveTextContent('mbgate.errors.port-conflict');
      expect(getAddButton()).toBeDisabled();

      setField('TCP port', '510');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(getAddButton()).toBeEnabled();
    });

    test('can not be added with invalid settings', async () => {
      await renderPage();

      clickButton('mbgate.buttons.add-port');
      selectMode('RTU');
      expect(getAddButton()).toBeDisabled();

      setField('Path', '/dev/ttyRS485-1');
      clickInDrawer('mbgate.buttons.add-port');

      expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('RTU /dev/ttyRS485-1');
      expect(screen.getByText('Modbus RTU')).toBeInTheDocument();
      expect(screen.getByText('/dev/ttyRS485-1, 9600, 8N1')).toBeInTheDocument();
    });
  });

  describe('port card', () => {
    test('edits the name and connection of an additional port', async () => {
      await renderPage([secondPort]);
      fireEvent.click(screen.getAllByRole('tab')[1]);

      clickButton('mbgate.buttons.configure');
      setField('Port name', 'Renamed');
      setField('TCP port', '1502');
      clickInDrawer('mbgate.buttons.done');

      expect(getTabs()[1]).toBe('RenamedTCP *:1502');
      expect(screen.getByText('*:1502')).toBeInTheDocument();
      expect((await save()).additional_ports).toEqual([makePort('Renamed', { host: '*', port: 1502 })]);
    });

    test('explains a conflict made by editing an additional port', async () => {
      await renderPage([secondPort]);
      fireEvent.click(screen.getAllByRole('tab')[1]);

      clickButton('mbgate.buttons.configure');
      setField('TCP port', '502');

      expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('mbgate.errors.port-conflict');
      expect(screen.getByText('mbgate.buttons.save').closest('button')).toBeDisabled();

      setField('TCP port', '510');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText('mbgate.buttons.save').closest('button')).toBeEnabled();
    });

    test('shows the default RTU settings that are omitted in the config', async () => {
      await renderPage([], { modbus: { path: '/dev/ttyRS485-1' } });

      expect(screen.getByText('/dev/ttyRS485-1, 9600, 8N1')).toBeInTheDocument();
    });

    test('has neither a name nor a delete button for the main port', async () => {
      await renderPage([secondPort]);

      expect(screen.queryByRole('button', { name: 'mbgate.buttons.delete-port' })).not.toBeInTheDocument();
      clickButton('mbgate.buttons.configure');

      expect(screen.queryByLabelText('Port name')).not.toBeInTheDocument();
      expect(screen.getByLabelText('TCP port')).toHaveValue('502');
    });

    test('marks invalid connection settings', async () => {
      await renderPage();
      expect(screen.queryByRole('img', { name: 'mbgate.errors.invalid-values' })).not.toBeInTheDocument();

      clickButton('mbgate.buttons.configure');
      setField('TCP port', '0');
      clickInDrawer('mbgate.buttons.done');

      expect(screen.getByRole('img', { name: 'mbgate.errors.invalid-values' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'mbgate.buttons.save' })).toBeDisabled();
    });
  });

  test('offers to add channels again after one is removed from a page with unsaved changes', async () => {
    devicesStoreMock.filteredDevices = new Map([['dev', { cells: new Set(['dev/a', 'dev/b']) }]]);
    await renderPage([], {
      registers: {
        coils: ['dev/a', 'dev/b'].map((topic, address) => ({ enabled: true, topic, unitId: 1, address })),
      },
    });
    expect(screen.getByText('mbgate.labels.no-controls')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Enabled dev/a'));
    clickButton('common.buttons.edit dev/b');
    clickInDrawer('forms.remove');
    const confirmation = screen.getByText('forms.confirm-remove').closest<HTMLElement>('[role="dialog"]');
    await act(async () => {
      fireEvent.click(within(confirmation).getByRole('button', { name: 'forms.remove' }));
    });

    expect(screen.queryByText('mbgate.labels.no-controls')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'mbgate.buttons.add' })).toBeInTheDocument();
  });

  test.each([
    { isWide: true, className: 'tabs-vertical' },
    { isWide: false, className: 'tabs-horizontal' },
  ])('shows $className when isWide is $isWide', async ({ isWide, className }) => {
    media.isWide = isWide;
    await renderPage();

    expect(screen.getByRole('tablist')).toHaveClass(className);
  });
});
