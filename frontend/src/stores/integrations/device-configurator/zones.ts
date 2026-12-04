import type { Zone, ZoneNameError } from './types';

// UUID v4 via getRandomValues: crypto.randomUUID is missing on pages served over http.
export const newZoneId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = 0x40 + (bytes[6] % 16);
  bytes[8] = 0x80 + (bytes[8] % 64);
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
};

const zoneKey = (name: string) => name.trim().toLowerCase();

export const sortZones = (zones: Zone[]) => [...zones].sort((a, b) => a.name.localeCompare(b.name));

// Zone with the same name, ignoring case and surrounding spaces.
export const findZone = (zones: Zone[], name: string) => zones.find((zone) => zoneKey(zone.name) === zoneKey(name));

export const zoneNameError = (zones: Zone[], id: string, name: string): ZoneNameError | null => {
  if (!name.trim()) {
    return 'empty';
  }
  const found = findZone(zones, name);
  return found && found.id !== id ? 'taken' : null;
};
