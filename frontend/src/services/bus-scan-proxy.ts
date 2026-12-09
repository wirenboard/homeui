import { createRpcProxy } from './rpc';

interface BusScanStartParams {
  scan_type: 'extended' | 'standard' | 'bootloader';
  preserve_old_results: boolean;
  port?: { path: string; protocol: 'modbus' | 'modbus-tcp' };
  out_of_order_slave_ids?: string[];
}

interface BusScanProxyMethods {
  Start: (params: BusScanStartParams) => Promise<void>;
  Stop: () => Promise<void>;
}

export const busScanProxy = createRpcProxy<BusScanProxyMethods>(
  'wb-mqtt-serial/bus-scan',
  ['Start', 'Stop'],
);
