// @vitest-environment happy-dom
import { CompletionContext, type CompletionSource } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { type DevicesStore } from '@/stores/devices';
import { getExtensions } from './index';

const devicesStore = {
  filteredDevices: new Map(),
  filteredTopics: [{ options: [{ value: 'buzzer/enabled' }] }],
  devices: new Map(),
} as unknown as DevicesStore;

const complete = async (code: string) => {
  const pos = code.indexOf('|');
  const state = EditorState.create({
    doc: code.replace('|', ''),
    extensions: getExtensions(devicesStore),
  });
  const context = new CompletionContext(state, pos, false);
  for (const source of state.languageDataAt<CompletionSource>('autocomplete', pos)) {
    const result = await source(context);
    if (result) {
      return { state, result };
    }
  }
  return { state, result: null };
};

describe('dev[] autocomplete', () => {
  test.each([
    ['dev["buzzer/enabled#|"]', 'dev["buzzer/enabled#readonly"]'],
    ['dev[\'buzzer/enabled#re|', 'dev[\'buzzer/enabled#readonly'],
    ['dev["other-device/Some Control#|"] = 1', 'dev["other-device/Some Control#readonly"] = 1'],
  ])('suggests control meta keys after "#" in %s', async (code, expected) => {
    const { state, result } = await complete(code);

    expect(result.options.map((option) => option.label)).toContain('error');
    const updated = state.update({
      changes: {
        from: result.from,
        to: result.to,
        insert: result.options.find((item) => item.label === 'readonly').label,
      },
    }).state.doc.toString();
    expect(updated).toBe(expected);
  });

  test('suggests topics before "#" is typed', async () => {
    const { result } = await complete('dev["buz|"]');

    expect(result.options.map((option) => option.label)).toEqual(['buzzer/enabled']);
  });

  test.each([
    'dev["buzzer#|"]',
    'dev[buzzer/enabled#|',
  ])('does not suggest meta keys without a quoted device/control in %s', async (code) => {
    const { result } = await complete(code);

    expect(result?.options.map((option) => option.label) ?? []).not.toContain('readonly');
  });
});

describe('controlChanges() autocomplete', () => {
  test.each([
    ['controlChanges(|)', 'controlChanges("buzzer/enabled")'],
    ['controlChanges("buz|")', 'controlChanges("buzzer/enabled")'],
    ['of controlChanges<boolean>(\'|\')) {', 'of controlChanges<boolean>(\'buzzer/enabled\')) {'],
  ])('suggests controls in %s', async (code, expected) => {
    const { state, result } = await complete(code);

    expect(result.options.map((option) => option.label)).toEqual(['buzzer/enabled']);
    const insert = result.options[0].apply as string;
    expect(state.update({ changes: { from: result.from, to: result.to, insert } }).state.doc.toString()).toBe(expected);
  });

  test('does not suggest controls after the first argument', async () => {
    const { result } = await complete('controlChanges("buzzer/enabled", |)');

    expect(result?.options.map((option) => option.label) ?? []).not.toContain('buzzer/enabled');
  });
});
