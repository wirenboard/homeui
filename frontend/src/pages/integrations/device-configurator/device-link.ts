// The address of a device of the configurator, and of its part: /integrations/device-configurator/<did>?pid=<pid>.
// Other pages link here through it, so the form of the address is said once.
export const deviceLink = (did?: string, pid?: number) =>
  `/integrations/device-configurator${did ? `/${encodeURIComponent(did)}` : ''}${did && pid ? `?pid=${pid}` : ''}`;
