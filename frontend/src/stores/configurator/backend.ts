import { ConfigSaveError, ConfigVersionError } from './errors';
import type { Adapter, AdapterExports, AdapterState, BackendStatus, Config, SaveBody } from './types';

export const CONFIG_URL = '/converter-ext/config';
const STATUS_URL = '/converter-ext/status';
const ADAPTERS_URL = '/converter-ext/adapters';
const EXPORTS_URL = '/converter-ext/exports';
const CHECK_URL = '/converter-ext/config/check';

const ADAPTER_STATES: AdapterState[] = ['ok', 'stopped', 'unreachable', 'timeout', 'error', 'unsupported', 'no_api'];

const isObject = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);

// Parsed JSON answer; null on a network error, an error status or not JSON.
const getJson = async (url: string): Promise<any> => {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

// Adapter description files; null if the converter did not return them.
export const fetchRegistry = async (): Promise<Adapter[] | null> => {
  const adapters = await getJson(ADAPTERS_URL);
  return Array.isArray(adapters) ? adapters : null;
};

// An answer that breaks the contract counts as an adapter error.
export const toAdapterExports = (item: any): AdapterExports | null => {
  if (!isObject(item) || typeof item.id !== 'string') {
    return null;
  }
  const error = typeof item.error === 'string' ? item.error : undefined;
  if (!ADAPTER_STATES.includes(item.state)) {
    return { id: item.id, state: 'error', error: error ?? String(item.state) };
  }
  if (item.state !== 'ok') {
    return { id: item.id, state: item.state, ...(error === undefined ? {} : { error }) };
  }
  if (typeof item.default !== 'boolean' || !isObject(item.devices)) {
    return { id: item.id, state: 'error', error: 'invalid answer' };
  }
  return { id: item.id, state: 'ok', default: item.default, devices: item.devices };
};

// null if the converter did not answer: network error, 404 on an older converter, not JSON.
export const fetchExports = async (): Promise<AdapterExports[] | null> => {
  const answer = await getJson(EXPORTS_URL);
  return Array.isArray(answer?.adapters) ? answer.adapters.map(toAdapterExports).filter(Boolean) : null;
};

const toOutcome = (exports: unknown): AdapterExports[] =>
  (Array.isArray(exports) ? exports.map(toAdapterExports).filter(Boolean) : []);

// Switch refusals and write failures after sending switches carry the converter's answer,
// which tells what the adapters did.
const saveError = (status: number, text: string) => {
  try {
    const answer = JSON.parse(text);
    const hasOutcome = Array.isArray(answer?.exports);
    if ((answer?.code === 'exports' || hasOutcome) && typeof answer.error === 'string') {
      return new ConfigSaveError(answer.error, hasOutcome ? toOutcome(answer.exports) : undefined);
    }
  } catch {
    // Not JSON: kept as is.
  }
  return new ConfigSaveError(`${status} ${text}`);
};

// Saves the config and the switches; outcome lists the adapters that were sent switches.
export const postConfig = async (body: SaveBody): Promise<{ config: Config; outcome: AdapterExports[] }> => {
  const response = await fetch(CONFIG_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: `${JSON.stringify(body, null, 2)}\n`,
  });
  if (!response.ok) {
    throw saveError(response.status, await response.text());
  }
  const { config, exports } = await response.json();
  return { config, outcome: toOutcome(exports) };
};

// Validates the config on the converter without writing; throws with the reason on refusal.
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
  const status = await getJson(STATUS_URL);
  return typeof status?.has_config === 'boolean' ? status : null;
};
