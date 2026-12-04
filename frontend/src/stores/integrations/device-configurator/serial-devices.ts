import { serialDeviceId } from './recipes';
import type { SerialDevice } from './types';

// wb-mqtt-serial config devices by MQTT id; empty if the config is unavailable.
export const loadSerialDevices = async (): Promise<Record<string, SerialDevice>> => {
  try {
    // Imported lazily: services pull in the MQTT client.
    const { serialProxy } = await import('@/services');
    const { config } = await serialProxy.Load({ lang: 'en' });
    const entries = (config?.ports ?? []).flatMap((port: any) => port?.devices ?? [])
      .filter((entry: any) => entry?.device_type && entry.enabled !== false)
      .map((entry: any) => [
        serialDeviceId(entry.device_type, entry.slave_id, entry.id),
        { deviceType: entry.device_type, params: entry },
      ]);
    return Object.fromEntries(entries.filter(([id]) => id));
  } catch {
    return {};
  }
};
