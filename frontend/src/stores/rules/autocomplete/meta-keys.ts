import type { Completion } from '@codemirror/autocomplete';

// Control meta fields of the Wiren Board MQTT conventions, which wb-rules reads and writes
// as dev["device/control#field"]; writing works for virtual devices only.
export const controlMetaKeys: Completion[] = [
  { label: 'error', detail: 'string' },
  { label: 'readonly', detail: 'boolean' },
  { label: 'type', detail: 'string' },
  { label: 'units', detail: 'string' },
  { label: 'min', detail: 'number' },
  { label: 'max', detail: 'number' },
  { label: 'precision', detail: 'number' },
  { label: 'order', detail: 'number' },
  { label: 'title', detail: 'JSON' },
  { label: 'enum', detail: 'JSON' },
].map((key) => ({ ...key, type: 'property' }));
