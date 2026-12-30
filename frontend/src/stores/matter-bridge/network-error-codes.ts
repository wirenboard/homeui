import { MatterBridgeNetworkErrorCode } from './types';

const NETWORK_ERROR_CODES = new Set<string>(Object.values(MatterBridgeNetworkErrorCode));

export const isNetworkErrorCode = (code: string): code is MatterBridgeNetworkErrorCode => NETWORK_ERROR_CODES.has(code);
