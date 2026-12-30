import type { Diagnostic } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { getControllerDiagnostics } from './controller-diagnostics';
import type { ControllerReport } from './types';

const content = 'let a = 1;\n  dev["x/y"] = b;\n';
const state = EditorState.create({ doc: content });
const error = (line: number, message: string) => ({ line, message });
const check = (line: number, message: string) => ({ line, message, column: 1, severity: 'error' as const });
const report = (value: Partial<ControllerReport>): ControllerReport => ({
  savedContent: content,
  loadError: null,
  checkDiagnostics: [],
  runtimeErrors: [],
  ...value,
});

describe('getControllerDiagnostics', () => {
  test('places a check result by its column and other errors at the first word', () => {
    expect(getControllerDiagnostics(state, report({
      checkDiagnostics: [{ line: 1, column: 5, severity: 'warning', message: 'check' }],
      loadError: error(1, 'load'),
      runtimeErrors: [error(2, 'runtime')],
    }), [])).toMatchObject([
      { from: 4, to: 10, severity: 'warning', message: 'check' },
      { from: 0, to: 10, severity: 'error', message: 'load' },
      { from: 13, to: 28, severity: 'error', message: 'runtime' },
    ]);
  });

  test('is empty while the text differs from the saved one', () => {
    const runtimeErrors = [error(1, 'runtime')];
    expect(getControllerDiagnostics(state, report({ savedContent: 'x', runtimeErrors }), [])).toEqual([]);
    expect(getControllerDiagnostics(state, report({ savedContent: null, runtimeErrors }), [])).toEqual([]);
  });

  test('does not take other line endings for a change', () => {
    const runtimeErrors = [error(1, 'runtime')];
    const savedContent = content.replaceAll('\n', '\r\n');
    expect(getControllerDiagnostics(state, report({ savedContent, runtimeErrors }), [])).toHaveLength(1);
  });

  describe('repeated messages', () => {
    const local = 'Cannot find name \'b\'.';
    const shown: Diagnostic[] = [{ from: 26, to: 27, severity: 'error', message: local }];
    const getMessages = (value: Partial<ControllerReport>, others = shown) =>
      getControllerDiagnostics(state, report(value), others).map(({ message }) => message);

    test('a check result is skipped when the editor shows the same at this line', () => {
      expect(getMessages({ checkDiagnostics: [check(2, local)] })).toEqual([]);
      expect(getMessages({ checkDiagnostics: [check(2, 'Cannot find name')] })).toEqual([]);
      expect(getMessages({ checkDiagnostics: [check(1, local)] })).toEqual([local]);
    });

    test.each([
      ['/wb-rules-modules/logger.mod', '/usr/share/wb-rules-modules/logger.mod'],
      ['/wb-rules-modules/dir/utils', '/etc/wb-rules-modules/dir/utils'],
      ['/dir/utils', '/etc/wb-rules/dir/utils'],
      ['/etc/wb-rules-modules/utils', '/etc/wb-rules-modules/utils'],
    ])('the module is %s in the editor and %s on the controller', (editorPath, path) => {
      const getMessage = (modulePath: string, name = 'x') =>
        `Property '${name}' does not exist on type 'typeof import("${modulePath}")'.`;
      const others = [{ ...shown[0], message: getMessage(editorPath) }];
      expect(getMessages({ checkDiagnostics: [check(2, getMessage(path))] }, others)).toEqual([]);

      const different = [getMessage(path, 'y'), getMessage(`${path}2`)];
      expect(getMessages({ checkDiagnostics: different.map((message) => check(2, message)) }, others))
        .toEqual(different);
    });

    test('a check result with more details is shown', () => {
      const detailed = `Argument is wrong.\n  ${local}`;
      expect(getMessages({ checkDiagnostics: [check(2, detailed)] })).toEqual([detailed]);
    });

    test('a load error differs from the message of the compiler by a prefix', () => {
      const loadError = error(2, `SyntaxError: ${local}`);
      expect(getMessages({ loadError })).toEqual([]);
      expect(getMessages({ loadError, checkDiagnostics: [check(2, local)] }, [])).toEqual([local]);
      expect(getMessages({ loadError }, [])).toEqual([`SyntaxError: ${local}`]);
    });

    test('a load error is also logged as a runtime one', () => {
      expect(getMessages({ loadError: error(2, 'E'), runtimeErrors: [error(2, 'E')] })).toEqual(['E']);
    });
  });

  test('skips lines outside the document', () => {
    expect(getControllerDiagnostics(state, report({
      runtimeErrors: [error(0, 'a'), error(40, 'b')],
      checkDiagnostics: [check(40, 'c')],
    }), [])).toEqual([]);
  });
});
