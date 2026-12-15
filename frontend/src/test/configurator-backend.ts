import { AxiosError, type AxiosResponse } from 'axios';
import type { ConfigDevice, SaveBody } from '@/stores/device-configurator/types';
import { request } from '@/test/mocks/request';

export const config = {
  schema_version: '0.7',
  devices: [
    {
      did: 'd10',
      name: 'wb-gpio',
      parts: [{
        pid: 1,
        type: 'switch.relay',
        name: 'Реле',
        properties: [{ role: 'on_off', binding: { state: '/devices/wb-gpio/controls/A1_OUT' } }],
      }],
    },
    { did: 'd30', name: 'X', parts: [{ pid: 1, type: 'thermostat', properties: [] }] },
  ],
};
export const json = JSON.stringify(config);

export const live = { meta: () => null };

// A backend answer; stubBackend resolves it as axios does for 2xx and rejects it otherwise.
export const respond = (body: unknown, ok = true, status = ok ? 200 : 500) => ({ ok, status, data: body });

// Axios-like settling of an answer or a promise of it; an Error rejects as a network failure.
const settle = async (answer: unknown) => {
  const settled = await answer;
  if (settled instanceof Error) {
    throw settled;
  }
  const { ok, status, data } = settled as ReturnType<typeof respond>;
  if (!ok) {
    throw new AxiosError(
      `Request failed with status code ${status}`, AxiosError.ERR_BAD_RESPONSE, undefined, undefined,
      { status, data } as AxiosResponse,
    );
  }
  return { data, status, headers: {} };
};

export const status = (extra: object = {}) => respond({ has_config: true, parses: true, path: '/p.json', ...extra });

// The backend assigns did and pid to new items and answers with the connectors from exposure.
export const converted = (body: SaveBody, exposure: unknown[], {
  didOf = (index: number) => `n${index}`, firstPid = 1, hasLastPid = false,
} = {}) => {
  const sent = body.config;
  return respond({
    ok: true,
    config: {
      ...sent,
      devices: sent.devices.map((device: ConfigDevice, index: number) => ({
        did: didOf(index),
        ...device,
        ...(hasLastPid ? { last_pid: device.parts.length } : {}),
        parts: device.parts.map((part, partIndex) => ({ pid: firstPid + partIndex, ...part })),
      })),
    },
    connectors: exposure,
  });
};

// Backend answers by URL; config POSTs go to posts. /status and /exposure answer in turn,
// the last one repeats.
export const stubBackend = (routes: {
  status?: unknown[]; config?: unknown; post?: unknown; connectors?: unknown; exposure?: unknown[]; saved?: unknown[];
  ids?: Parameters<typeof converted>[2];
}) => {
  const statuses = [...(routes.status ?? [])];
  const exposure = [...(routes.exposure ?? [respond(null, false, 404)])];
  const posts: SaveBody[] = [];
  request.get.mockReset().mockImplementation(async (url: string) => {
    if (url.endsWith('/connectors')) {
      return settle(routes.connectors ?? respond(null, false));
    }
    if (url.endsWith('/exposure')) {
      return settle(exposure.length > 1 ? exposure.shift() : exposure[0]);
    }
    if (url.endsWith('/status')) {
      return settle(statuses.length > 1 ? statuses.shift() : statuses[0]);
    }
    return settle(routes.config);
  });
  request.post.mockReset().mockImplementation(async (_url: string, body: SaveBody) => {
    posts.push(body);
    return settle(routes.post ?? converted(body, routes.saved ?? [], routes.ids));
  });
  return posts;
};
