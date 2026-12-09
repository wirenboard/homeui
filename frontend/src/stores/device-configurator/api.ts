import { isAxiosError } from 'axios';
import { request } from '@/utils/request';
import { ConfigInvalidError, ConfigSaveError, ConfigVersionError } from './errors';
import type { Adapter, AdapterExports, BackendStatus, Config, SaveBody } from './types';

const CONFIG_URL = '/converter-ext/config';
const STATUS_URL = '/converter-ext/status';
const ADAPTERS_URL = '/converter-ext/adapters';
const EXPORTS_URL = '/converter-ext/exports';
const CHECK_URL = '/converter-ext/config/check';

// The status and the config must be fresh, not from the browser cache.
const NO_CACHE = { headers: { 'Cache-Control': 'no-cache' } };

// Answer data; null on a network error, an error status or an HTML answer.
const getJson = async (url: string): Promise<any> => {
  try {
    return (await request.get(url, NO_CACHE)).data;
  } catch {
    return null;
  }
};

// Adapter description files; null if the converter did not return them.
export const fetchRegistry = async (): Promise<Adapter[] | null> => {
  const adapters = await getJson(ADAPTERS_URL);
  return Array.isArray(adapters) ? adapters : null;
};

// null if the converter did not answer: network error, 404 on an older converter, not JSON.
// An ok answer without the setting for new devices is of an older converter: its switches would be read wrong.
const checked = (item: AdapterExports): AdapterExports => (
  item.state === 'ok' && typeof item.export_new_devices !== 'boolean' ? { id: item.id, state: 'unsupported' } : item
);

export const fetchExports = async (): Promise<AdapterExports[] | null> => {
  const answer = await getJson(EXPORTS_URL);
  return Array.isArray(answer?.adapters) ? answer.adapters.map(checked) : null;
};

const toOutcome = (exports: unknown): AdapterExports[] =>
  (Array.isArray(exports) ? exports.map(checked) : []);

// Switch refusals and write failures after sending switches carry the converter's answer,
// which tells what the adapters did.
const saveError = (status: number, answer: any) => {
  const hasOutcome = Array.isArray(answer?.exports);
  if ((answer?.code === 'exports' || hasOutcome) && typeof answer.error === 'string') {
    return new ConfigSaveError(answer.error, hasOutcome ? toOutcome(answer.exports) : undefined);
  }
  return new ConfigSaveError(`${status} ${typeof answer === 'string' ? answer : JSON.stringify(answer) ?? ''}`);
};

// Saves the config and the switches; outcome lists the adapters that were sent switches.
export const postConfig = async (body: SaveBody): Promise<{ config: Config; outcome: AdapterExports[] }> => {
  try {
    const { data: { config, exports } } = await request.post(CONFIG_URL, body);
    return { config, outcome: toOutcome(exports) };
  } catch (error) {
    throw isAxiosError(error) && error.response ? saveError(error.response.status, error.response.data) : error;
  }
};

// Validates the config on the converter without writing; throws with the reason on refusal.
export const checkConfig = async (text: string) => {
  try {
    // Identity transform: axios would JSON-encode a text that is not valid JSON.
    await request.post(CHECK_URL, text, { transformRequest: [(data) => data] });
  } catch (error) {
    if (!isAxiosError(error) || !error.response) {
      throw error;
    }
    const answer = error.response.data;
    throw answer?.code === 'version'
      ? new ConfigVersionError(answer.version, answer.expected)
      : new Error(answer?.error ?? String(error.response.status));
  }
};

// The stored config; throws ConfigVersionError or ConfigInvalidError if the converter refuses it.
export const fetchConfig = async (): Promise<Config> => {
  try {
    return (await request.get<Config>(CONFIG_URL, NO_CACHE)).data;
  } catch (error) {
    if (!isAxiosError(error) || !error.response) {
      throw error;
    }
    const { status, data: answer } = error.response;
    if (status === 422) {
      throw answer.code === 'version'
        ? new ConfigVersionError(answer.version, answer.expected, answer.path)
        : new ConfigInvalidError(answer.path, answer.error);
    }
    throw new Error(String(status));
  }
};

export const fetchStatus = async (): Promise<BackendStatus | null> => {
  const status = await getJson(STATUS_URL);
  return typeof status?.has_config === 'boolean' ? status : null;
};
