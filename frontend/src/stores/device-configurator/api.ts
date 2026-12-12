import { isAxiosError } from 'axios';
import { request } from '@/utils/request';
import { BackendVersionError, ConfigInvalidError, ConfigSaveError, ConfigVersionError } from './errors';
import type { Adapter, AdapterExposure, BackendStatus, Config, SaveBody } from './types';

const CONFIG_URL = '/device-configurator/config';
const STATUS_URL = '/device-configurator/status';
const ADAPTERS_URL = '/device-configurator/adapters';
const EXPOSURE_URL = '/device-configurator/exposure';
const CHECK_URL = '/device-configurator/config/check';

// The status and the config must be fresh, not from the browser cache.
const NO_CACHE = { headers: { 'Cache-Control': 'no-cache' } };

const getJson = async (url: string): Promise<any> => {
  try {
    return (await request.get(url, NO_CACHE)).data;
  } catch {
    return null;
  }
};

export const fetchRegistry = async (): Promise<Adapter[] | null> => {
  const adapters = await getJson(ADAPTERS_URL);
  return Array.isArray(adapters) ? adapters : null;
};

// A guard: the backend says "ok" only with the setting for new devices; without it the switches would be read wrong.
const checked = (item: AdapterExposure): AdapterExposure => (
  item.state === 'ok' && typeof item.expose_new_devices !== 'boolean' ? { id: item.id, state: 'unsupported' } : item
);

export const fetchExposure = async (): Promise<AdapterExposure[] | null> => {
  const answer = await getJson(EXPOSURE_URL);
  return Array.isArray(answer?.adapters) ? answer.adapters.map(checked) : null;
};

const toOutcome = (exposure: unknown): AdapterExposure[] =>
  (Array.isArray(exposure) ? exposure.map(checked) : []);

// A write failure after sending switches carries what the adapters did.
const saveError = (status: number, answer: any) => {
  if (answer?.code === 'version') {
    return new BackendVersionError(answer.expected);
  }
  if (typeof answer?.error === 'string') {
    return new ConfigSaveError(answer.error, Array.isArray(answer.exposure) ? toOutcome(answer.exposure) : undefined);
  }
  return new ConfigSaveError(`${status} ${typeof answer === 'string' ? answer : JSON.stringify(answer) ?? ''}`);
};

export const postConfig = async (body: SaveBody): Promise<{ config: Config; outcome: AdapterExposure[] }> => {
  try {
    const { data: { config, exposure } } = await request.post(CONFIG_URL, body);
    return { config, outcome: toOutcome(exposure) };
  } catch (error) {
    throw isAxiosError(error) && error.response ? saveError(error.response.status, error.response.data) : error;
  }
};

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
