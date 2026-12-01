import type { Adapter, BackendStatus } from './types';

const STATUS_URL = '/converter-ext/status';
const ADAPTERS_URL = '/converter-ext/adapters';

// Реестр адаптеров с признаком работы службы; у старого конвертера его нет, реестр берётся из /status.
export const fetchAdapters = async (status: BackendStatus | null): Promise<Adapter[]> => {
  try {
    const response = await fetch(ADAPTERS_URL, { cache: 'no-store' });
    const adapters = response.ok ? await response.json() : null;
    if (Array.isArray(adapters)) {
      const active = new Map((status?.adapters ?? []).map((adapter) => [adapter.id, adapter.active]));
      return adapters.map((adapter: Adapter) => ({ ...adapter, active: active.get(adapter.id) }));
    }
  } catch {
    // Ответ не JSON: дальше реестр из /status.
  }
  return (status?.adapters ?? []).filter((adapter) => adapter.installed !== false);
};

export const fetchStatus = async (): Promise<BackendStatus | null> => {
  try {
    const response = await fetch(STATUS_URL, { cache: 'no-store' });
    const status = response.ok ? await response.json() : null;
    return typeof status?.has_config === 'boolean' ? status : null;
  } catch {
    return null;
  }
};
