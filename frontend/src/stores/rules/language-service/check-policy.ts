import ts from 'typescript';
import { TS_RULE_FILE_EXTENSION_RX } from '../rule-file-extension';

// Everything here repeats the check wb-rules runs on the controller, so that both give the same result

const TOP_LEVEL_RETURN = 1108;
const LOOSE_JS_CODES = new Set([1101, 1102, 2362, 2363, 2410, 2630, 2703]);

export const compilerOptions: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  lib: ['lib.esnext.d.ts'],
  types: [],
  allowJs: true,
  checkJs: true,
  strict: false,
  noEmit: true,
  module: ts.ModuleKind.Preserve,
  moduleDetection: ts.ModuleDetectionKind.Force,
  allowImportingTsExtensions: true,
};

const VARIABLE_NAME_RX = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;

/** defineAlias() creates global variables, which the compiler knows nothing about. */
export const getAliasDeclarations = (sourceFile: ts.SourceFile): string => {
  const names = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'defineAlias'
      && node.arguments.length && ts.isStringLiteralLike(node.arguments[0])) {
      names.add(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return Array.from(names)
    .filter((name) => VARIABLE_NAME_RX.test(name))
    .map((name) => `declare var ${name}: any;\n`)
    .join('');
};

export const applyCheckPolicy = (sourceFile: ts.SourceFile, diagnostics: ts.Diagnostic[]): ts.Diagnostic[] => {
  const isJs = !TS_RULE_FILE_EXTENSION_RX.test(sourceFile.fileName);
  return diagnostics
    .filter(({ code }) => code !== TOP_LEVEL_RETURN && !(isJs && LOOSE_JS_CODES.has(code)))
    .map((item) => (isJs ? { ...item, category: ts.DiagnosticCategory.Warning } : item));
};
