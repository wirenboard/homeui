// @vitest-environment happy-dom
import { CompletionContext, type CompletionSource } from '@codemirror/autocomplete';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { type DevicesStore } from '@/stores/devices';
import { createLanguageService } from '../language-service';
import { snippets } from './snippets';
import { getExtensions } from './index';

const devicesStore = {
  filteredDevices: new Map(),
  filteredTopics: [{ options: [{ value: 'wb/relay' }] }],
  devices: new Map(),
} as unknown as DevicesStore;

const complete = async (doc: string, typeSource?: CompletionSource, serviceExtensions: Extension = []) => {
  const extensions = getExtensions(devicesStore, { isTypeScript: true, typeSource });
  const state = EditorState.create({ doc, extensions: [extensions, serviceExtensions] });
  const context = new CompletionContext(state, doc.length, true);
  const results = await Promise.all(state.languageDataAt<CompletionSource>('autocomplete', doc.length)
    .map((source) => source(context)));
  return results.flatMap((result) => result?.options.map(({ label }) => label) ?? []);
};

const makeSource = (from: number, labels: string[]) => vi.fn<CompletionSource>(() => ({
  from,
  options: labels.map((label) => ({ label })),
}));

describe('completion with the language service', () => {
  test('adds snippets to the names of the language service without duplicates', async () => {
    const [{ label }] = snippets;
    const labels = await complete('d', makeSource(0, [label, 'dev']));
    expect(labels).toContain('dev');
    expect(labels.filter((item) => item === label)).toHaveLength(1);
  });

  test('suggests only members after a dot', async () => {
    expect(await complete('log.d', makeSource(4, ['debug']))).toEqual(['debug']);
  });

  test('prefers controls inside dev[]', async () => {
    const typeSource = makeSource(5, ['wrong']);
    expect(await complete('dev["', typeSource)).toEqual(['wb/relay']);
    expect(typeSource).not.toHaveBeenCalled();
  });

  test('suggests the controls of the device in a variable', async () => {
    const types = `
      type Device<T> = { getControl<K extends keyof T & string>(name: K): object; getControl(name: string): object };
      declare function defineVirtualDevice<T>(id: string, spec: { cells: T }): Device<T>;
      declare function getDevice(id: string): Device<Record<string, object>>;
    `;
    const { completionSource, extensions } = createLanguageService({
      path: 'a.js', types, resolveModule: vi.fn(), onImportsChange: vi.fn(),
    });
    const completeControl = async (code: string) => {
      const doc = `const lamp = defineVirtualDevice("lamp", { cells: { power: {}, "Channel 1": {} } });\n${code}`;
      const view = new EditorView({ state: EditorState.create({ doc, extensions }) });
      const labels = await complete(doc, completionSource, extensions);
      view.destroy();
      return labels;
    };

    expect(await completeControl('lamp.getControl("')).toEqual(['power', 'Channel 1']);
    expect(await completeControl('lamp.getControl("Channel ')).toEqual(['power', 'Channel 1']);
    expect(await completeControl('getDevice(id).getControl("po')).toEqual([]);
    expect(await completeControl('getControl("')).toEqual(['wb/relay']);
  });

  test('suggests nothing for the device in a variable without the types', async () => {
    expect(await complete('lamp.getControl("')).toEqual([]);
  });

  test.each([
    ['getControl("|', 'getControl("wb/relay'],
    ['getControl(|', 'getControl("wb/relay"'],
    ['getDevice("wb").getControl("|', 'getDevice("wb").getControl("relay'],
    ['getDevice("wb")?.getControl(|', 'getDevice("wb")?.getControl("relay"'],
  ])('completes %s with the right quotes', async (code, expected) => {
    const devices = new Map([['wb', { getControls: () => ['relay'] }]]);
    const extensions = getExtensions({ ...devicesStore, devices } as unknown as DevicesStore);
    const state = EditorState.create({ doc: code.replace('|', ''), extensions });
    const context = new CompletionContext(state, state.doc.length, false);
    const [result] = (await Promise.all(state.languageDataAt<CompletionSource>('autocomplete', context.pos)
      .map((source) => source(context)))).filter(Boolean);
    const [{ apply }] = result.options;
    const changes = { from: result.from, to: result.to, insert: apply as string };
    expect(state.update({ changes }).state.doc.toString()).toBe(expected);
  });

  test('suggests the controls that appear after the editor is opened', async () => {
    const store = { ...devicesStore, filteredTopics: [] };
    const state = EditorState.create({ doc: 'dev["', extensions: getExtensions(store as unknown as DevicesStore) });
    store.filteredTopics = [{ options: [{ value: 'new/control' }] }];
    const results = await Promise.all(state.languageDataAt<CompletionSource>('autocomplete', 5)
      .map((source) => source(new CompletionContext(state, 5, false))));
    expect(results.flatMap((result) => result?.options.map(({ label }) => label) ?? [])).toEqual(['new/control']);
  });

  test('falls back to snippets when there is nothing to suggest', async () => {
    const [{ label }] = snippets;
    expect(await complete(label.slice(0, 3), makeSource(0, []))).toContain(label);
    expect(await complete(label.slice(0, 3))).toContain(label);
  });

  test('stays silent inside an ordinary string', async () => {
    const typeSource = makeSource(9, ['wrong']);
    expect(await complete('let a = "d', typeSource)).toEqual([]);
    expect(typeSource).not.toHaveBeenCalled();
  });
});
