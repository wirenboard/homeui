// @vitest-environment happy-dom
import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { ResolvedModule } from '../types';
import { createLanguageService } from './language-service';

// The part of wb-rules.d.ts these tests need, the real one comes from the controller
const TYPES = `
interface TypeMappings { switch: boolean; value: number; text: string }
interface WbControls {}
declare var dev: { [K in keyof WbControls]: TypeMappings[WbControls[K] & keyof TypeMappings] } & Record<string, any>;
/** Writes a message to the log. */
declare function log(message?: unknown): void;
declare function sleep(milliseconds: number): Promise<void>;
declare function defineAlias(name: string, ref: string): void;
declare function isOn(): Promise<boolean>;
declare function getAny(): any;
declare function setHandler(handler: () => void): void;
declare function getEither(): number | Promise<number>;
declare module "*";
`;

const views: EditorView[] = [];

const open = (
  path: string,
  doc: string,
  resolveModule: (from: string, specifier: string) => Promise<ResolvedModule> = () => Promise.reject(new Error()),
) => {
  const onImportsChange = vi.fn();
  const service = createLanguageService({ path, types: TYPES, resolveModule, onImportsChange });
  const view = new EditorView({ state: EditorState.create({ doc, extensions: service.extensions }) });
  views.push(view);
  const getProblems = () => service.getDiagnostics()
    .map(({ from, severity, message }) => `${view.state.doc.lineAt(from).number} ${severity} ${message}`);
  return { service, view, getProblems, onImportsChange };
};

describe('language service', () => {
  afterEach(() => {
    views.splice(0).forEach((view) => view.destroy());
  });

  test('checks the text as it is typed', () => {
    const { view, getProblems } = open('a.ts', '');
    expect(getProblems()).toEqual([]);
    view.dispatch({ changes: { from: 0, insert: 'const a: number = "x";' } });
    expect(getProblems()).toEqual(['1 error Type \'string\' is not assignable to type \'number\'.']);
  });

  test('uses the types of the current controls', () => {
    const { service, getProblems } = open('a.ts', 'dev["wb/relay"] = "on";');
    expect(getProblems()).toEqual([]);
    service.setControlsRegistry('interface WbControls { "wb/relay": "switch" }');
    expect(getProblems()).toEqual(['1 error Type \'string\' is not assignable to type \'boolean\'.']);
  });

  test('is loose with JavaScript, like the check on the controller', () => {
    const source = 'let n = 1;\nn = "x";\nconst d = new Date() - new Date();\nreturn;';
    expect(open('a.js', source).getProblems())
      .toEqual(['2 warning Type \'string\' is not assignable to type \'number\'.']);
    expect(open('a.ts', source).getProblems().map((item) => item.slice(0, 7)))
      .toEqual(['2 error', '3 error', '3 error']);
  });

  test.each([
    'lamp = true;',
    'test = true;',
    'process = 1;',
    'log({ lamp });',
  ])('knows the variables created by defineAlias in %s', (code) => {
    const aliases = ['lamp', 'test', 'process', 'not a name'].map((name) => `defineAlias("${name}", "wb/relay");`);
    expect(open('a.ts', `${aliases.join('')}\n${code}`).getProblems()).toEqual([]);
    expect(open('a.ts', code).getProblems()).toHaveLength(1);
  });

  test('forgets an alias removed from the text', () => {
    const { view, getProblems } = open('a.ts', 'defineAlias("lamp", "a/b");\nlamp = 1;');
    expect(getProblems()).toEqual([]);
    view.dispatch({ changes: { from: 0, to: 27 } });
    expect(getProblems()).toEqual([expect.stringMatching(/^2 error Cannot find name 'lamp'/)]);
  });

  describe('forgotten await', () => {
    const CONDITION = 'This condition is always true';
    const ENDLESS_LOOP = 'This Promise is not awaited';
    const USELESS = 'await has no effect here';
    const CONTROL = 'A Promise is written to the control';

    test.each([
      ['if (isOn()) log();', CONDITION],
      ['while (sleep(10)) {}', CONDITION],
      ['do {} while (isOn());', CONDITION],
      ['for (; isOn();) {}', CONDITION],
      ['log(isOn() ? 1 : 2);', CONDITION],
      ['while (true) { sleep(10); }', ENDLESS_LOOP],
      ['for (;;) { sleep(10); }', ENDLESS_LOOP],
      ['do { sleep(10); } while (true);', ENDLESS_LOOP],
      ['await log();', USELESS],
      ['dev["a/b"] = isOn();', CONTROL],
    ])('is reported in %s', (code, message) => {
      expect(open('a.ts', code).getProblems()).toEqual([expect.stringContaining(`1 warning ${message}`)]);
    });

    test.each([
      'if (await isOn()) { sleep(10); }',
      'for (let i = 0; i < 3; i++) { sleep(10); }',
      'while (true) { (async () => {})(); await sleep(10); }',
      'while (true) { setHandler(() => { sleep(10); }); await sleep(10); }',
      'await getAny();',
      'await getEither();',
      '{ const dev: Record<string, unknown> = {}; dev["a/b"] = isOn(); }',
      'dev["a/b"] = await isOn();',
    ])('is not reported in %s', (code) => {
      expect(open('a.ts', code).getProblems()).toEqual([]);
    });
  });

  test('takes the types from the imported modules and follows their changes', async () => {
    vi.useFakeTimers();
    let type = 'string';
    const resolveModule = vi.fn(async () => ({
      path: '/etc/wb-rules-modules/lib.ts',
      content: `export const greet = (name: ${type}) => name;`,
    }));
    const { service, getProblems, onImportsChange } = open(
      'a.ts', 'import { greet } from "lib";\ngreet(1);', resolveModule,
    );
    expect(getProblems()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(resolveModule).toHaveBeenCalledWith('a.ts', 'lib');
    expect(onImportsChange).toHaveBeenCalledTimes(1);
    expect(getProblems()).toEqual([expect.stringMatching(/^2 error Argument of type 'number'/)]);

    type = 'number';
    service.reloadImports();
    await vi.advanceTimersByTimeAsync(0);
    expect(onImportsChange).toHaveBeenCalledTimes(2);
    expect(getProblems()).toEqual([]);
    vi.useRealTimers();
  });

  test('forgets a module that is no longer imported', async () => {
    vi.useFakeTimers();
    const { view, getProblems } = open('a.ts', 'import { a } from "lib";\nconst b: string = a;', async () => ({
      path: '/etc/wb-rules-modules/lib.ts', content: 'export const a = 1; declare global { var fromLib: number }',
    }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(getProblems()).toHaveLength(1);
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'log(fromLib);' } });
    expect(getProblems()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(getProblems()).toEqual([expect.stringMatching(/^1 error Cannot find name 'fromLib'/)]);
    vi.useRealTimers();
  });

  test('completes the API of wb-rules with its description', async () => {
    const { service, view } = open('a.ts', 'lo');
    const result = await service.completionSource(new CompletionContext(view.state, 2, true, view));
    const option = result.options.find(({ label }) => label === 'log');
    const info = await (option.info as () => Promise<Node> | Node)();
    expect(info.textContent).toBe('function log(message?: unknown): void\n\nWrites a message to the log.');
  });
});
