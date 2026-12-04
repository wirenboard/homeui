import { vi } from 'vitest';
import type { ConfigDevice } from './types';

export const config = {
  schema_version: '0.7',
  devices: [
    {
      did: 'd10',
      name: 'wb-gpio',
      parts: [{
        pid: 1,
        type: 'switch',
        name: 'Реле',
        properties: [{ role: 'on_off', binding: { state: '/devices/wb-gpio/controls/A1_OUT' } }],
      }],
    },
    { did: 'd30', name: 'X', parts: [{ pid: 1, type: 'thermostat', properties: [] }] },
  ],
};
export const json = JSON.stringify(config);

export const live = { meta: () => null };

export const respond = (body: unknown, ok = true, status = ok ? 200 : 500) => ({
  ok,
  status,
  json: async () => body,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

export const status = (extra: object = {}) => respond({ has_config: true, parses: true, path: '/p.json', ...extra });

// The converter assigns did and pid to new items and answers with the adapters from exports.
export const converted = (body: string, exports: unknown[], {
  didOf = (index: number) => `n${index}`, firstPid = 1, hasLastPid = false,
} = {}) => {
  const sent = JSON.parse(body).config;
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
    exports,
  });
};

// Backend answers by URL; config POSTs go to posts. /status and /exports answer in turn,
// the last one repeats.
export const stubBackend = (routes: {
  status?: unknown[]; config?: unknown; post?: unknown; adapters?: unknown; exports?: unknown[]; saved?: unknown[];
  ids?: Parameters<typeof converted>[2];
}) => {
  const statuses = [...(routes.status ?? [])];
  const exports = [...(routes.exports ?? [respond(null, false, 404)])];
  const posts: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: unknown }) => {
    if (url.endsWith('/adapters')) {
      return routes.adapters ?? respond(null, false);
    }
    if (url.endsWith('/exports')) {
      return exports.length > 1 ? exports.shift() : exports[0];
    }
    if (url.endsWith('/status')) {
      const next = statuses.length > 1 ? statuses.shift() : statuses[0];
      return next instanceof Error ? Promise.reject(next) : next;
    }
    if (init?.method === 'POST') {
      posts.push(String(init.body));
      return routes.post ?? converted(String(init.body), routes.saved ?? [], routes.ids);
    }
    return routes.config;
  }));
  return posts;
};
