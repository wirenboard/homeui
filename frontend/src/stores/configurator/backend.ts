import { ConfigVersionError } from './errors';
import type { Adapter, BackendStatus } from './types';

const STATUS_URL = '/converter-ext/status';
const ADAPTERS_URL = '/converter-ext/adapters';
const CHECK_URL = '/converter-ext/config/check';

// Реестр адаптеров с признаком работы службы; null, если конвертер его не отдал.
export const fetchRegistry = async (status: BackendStatus | null): Promise<Adapter[] | null> => {
  try {
    const response = await fetch(ADAPTERS_URL, { cache: 'no-store' });
    const adapters = response.ok ? await response.json() : null;
    if (Array.isArray(adapters)) {
      const active = new Map((status?.adapters ?? []).map((adapter) => [adapter.id, adapter.active]));
      return adapters.map((adapter: Adapter) => ({ ...adapter, active: active.get(adapter.id) }));
    }
  } catch {
    // Ответ не JSON: реестра нет.
  }
  return null;
};

// Адаптеры из /status старого конвертера: без default, только для показа.
export const statusAdapters = (status: BackendStatus | null): Adapter[] =>
  (status?.adapters ?? []).filter((adapter) => adapter.installed !== false);

// Проверяет конфиг на конвертере без записи; при отказе бросает ошибку с причиной.
export const checkConfig = async (text: string) => {
  const response = await fetch(CHECK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: text,
  });
  if (!response.ok) {
    const answer = await response.json().catch(() => null);
    throw answer?.code === 'version'
      ? new ConfigVersionError(answer.version, answer.expected)
      : new Error(answer?.error ?? String(response.status));
  }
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
