import type { Diagnostic } from '@codemirror/lint';
import { ViewPlugin } from '@codemirror/view';
import { createSystem, createVirtualTypeScriptEnvironment } from '@typescript/vfs';
import { tsAutocomplete, tsFacet, tsHover } from '@valtown/codemirror-ts';
import ts from 'typescript';
import { getAwaitDiagnostics } from './await-diagnostics';
import { applyCheckPolicy, compilerOptions, getAliasDeclarations } from './check-policy';
import { createImportLoader, MODULES_ROOT } from './import-loader';
import { renderSymbolInfo, withSymbolInfo } from './symbol-info';
import type { LanguageService, LanguageServiceParams } from './types';

const TYPES_FILE = '/wb-rules.d.ts';
const CONTROLS_FILE = '/wb-controls.d.ts';
const ALIASES_FILE = '/wb-aliases.d.ts';
const IMPORTS_DELAY = 400;

const libFiles: Record<string, string> = import.meta.glob(
  ['/node_modules/typescript/lib/lib.es*.d.ts', '/node_modules/typescript/lib/lib.decorators*.d.ts'],
  { query: '?raw', import: 'default', eager: true },
);

// The virtual file system takes an empty file for a missing one
const toFileContent = (text: string) => text || '\n';

/** Not reused between rules: the types, the controls and the modules may change on the controller. */
export const createLanguageService = (
  { path, types, resolveModule, onImportsChange }: LanguageServiceParams,
): LanguageService => {
  const file = `/${path}`;
  const files = new Map(
    Object.entries(libFiles).map(([libPath, content]) => [libPath.replace(/^.*\//, '/'), content]),
  );
  files.set(TYPES_FILE, types);
  files.set(CONTROLS_FILE, toFileContent(''));
  files.set(ALIASES_FILE, toFileContent(''));
  files.set(file, toFileContent(''));

  const env = createVirtualTypeScriptEnvironment(
    createSystem(files),
    [file, TYPES_FILE, CONTROLS_FILE, ALIASES_FILE],
    ts,
    { ...compilerOptions, paths: { '*': [`${MODULES_ROOT}/*`] } },
  );

  const importLoader = createImportLoader({
    rootFile: file,
    rulePath: path,
    resolveModule,
    // It overwrites an existing file too
    writeFile: (modulePath, content) => env.createFile(modulePath, toFileContent(content)),
    deleteFile: (modulePath) => env.deleteFile(modulePath),
  });

  const loadImports = async () => {
    if (await importLoader.load(env.getSourceFile(file).text)) {
      onImportsChange();
    }
  };

  const sync = ViewPlugin.define((view) => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      env.updateFile(file, toFileContent(view.state.doc.toString()));
      clearTimeout(timer);
      timer = setTimeout(() => void loadImports(), IMPORTS_DELAY);
    };
    update();

    return {
      update: ({ docChanged }) => {
        if (docChanged) {
          update();
        }
      },
      destroy: () => {
        clearTimeout(timer);
      },
    };
  });

  const updateAliases = () => {
    const declarations = toFileContent(getAliasDeclarations(env.getSourceFile(file)));
    if (env.getSourceFile(ALIASES_FILE).text !== declarations) {
      env.updateFile(ALIASES_FILE, declarations);
    }
  };

  const getDiagnostics = () => {
    updateAliases();
    const program = env.languageService.getProgram();
    const sourceFile = program.getSourceFile(file);
    return applyCheckPolicy(sourceFile, [
      ...env.languageService.getSyntacticDiagnostics(file),
      ...env.languageService.getSemanticDiagnostics(file),
      ...getAwaitDiagnostics(program, sourceFile),
    ]).map(({ start, length, category, messageText }): Diagnostic => ({
      from: start,
      to: start + length,
      severity: category === ts.DiagnosticCategory.Error ? 'error' : 'warning',
      message: ts.flattenDiagnosticMessageText(messageText, '\n'),
    }));
  };

  return {
    extensions: [
      // By default, the package hides the names it doesn't know, so the whole API of wb-rules
      tsFacet.of({ env, path: file, keepLegacyLimitationForAutocompletionSymbols: false }),
      sync,
      tsHover({ renderTooltip: ({ quickInfo }) => ({ dom: renderSymbolInfo(quickInfo) }) }),
    ],
    completionSource: withSymbolInfo(tsAutocomplete(), env, file),
    getDiagnostics,
    setControlsRegistry: (declaration) => env.updateFile(CONTROLS_FILE, toFileContent(declaration)),
    reloadImports: () => {
      importLoader.reset();
      void loadImports();
    },
  };
};
