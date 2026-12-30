import ts from 'typescript';
import { isConnectionError } from '@/services/rpc-error';
import type { ResolvedModule } from '../types';
import type { ImportLoader, ImportLoaderParams } from './types';

export const MODULES_ROOT = '/wb-rules-modules';

const MAX_FILES = 50;
const MAX_DEPTH = 8;
const MAX_TIME = 5000;

const isBare = (specifier: string) => !/^\.{0,2}\//.test(specifier);

export const getImportSpecifiers = (source: string) => {
  const specifiers = ts.preProcessFile(source, true, true).importedFiles
    // Unlike import, require() looks for "./x" in the module directories, which Editor.ResolveModule doesn't do
    .filter(({ fileName, pos }) => isBare(fileName) || !/\brequire\s*\(\s*["'`]$/.test(source.slice(0, pos + 1)))
    .map(({ fileName }) => fileName);
  return Array.from(new Set(specifiers));
};

// The directories of the controller are unknown, so the files are placed where the compiler will look for them:
// next to the importing file or in the common directory of modules
const getVirtualPath = (importer: string, specifier: string, realPath: string) => {
  if (specifier.startsWith('/')) {
    return realPath;
  }
  const directory = isBare(specifier) ? `${MODULES_ROOT}/` : importer;
  const fileName = realPath.slice(realPath.lastIndexOf('/') + 1);
  const { pathname } = new URL(specifier.replace(/[^/]*$/, '') + encodeURIComponent(fileName), `file://${directory}`);
  return decodeURIComponent(pathname);
};

/** Keeps the modules that the rule imports in the virtual file system. */
export const createImportLoader = (
  { rootFile, rulePath, resolveModule, writeFile, deleteFile }: ImportLoaderParams,
): ImportLoader => {
  const files = new Map<string, string>();
  let answers = new Map<string, Promise<ResolvedModule | null>>();
  let lastLoadId = 0;

  const resolve = (from: string, specifier: string) => {
    const key = `${from}\n${specifier}`;
    const cache = answers;
    if (!cache.has(key)) {
      cache.set(key, resolveModule(from, specifier).catch((error: unknown) => {
        if (isConnectionError(error)) {
          cache.delete(key);
        }
        return null;
      }));
    }
    return cache.get(key);
  };

  return {
    /** Tells if the files have changed. */
    load: async (ruleSource) => {
      lastLoadId += 1;
      const loadId = lastLoadId;
      const deadline = Date.now() + MAX_TIME;
      const used = new Set([rootFile]);
      const queue = [{ file: rootFile, from: rulePath, source: ruleSource, depth: 0 }];
      let hasChanges = false;

      for (const { file, from, source, depth } of queue) {
        for (const specifier of depth < MAX_DEPTH ? getImportSpecifiers(source) : []) {
          const timeLeft = deadline - Date.now();
          if (used.size > MAX_FILES || timeLeft <= 0) {
            return hasChanges;
          }
          const module = await Promise.race([
            resolve(from, specifier),
            new Promise<null>((done) => setTimeout(done, timeLeft, null)),
          ]);
          // A newer load has the current text of the rule
          if (loadId !== lastLoadId) {
            return hasChanges;
          }
          const path = module && getVirtualPath(file, specifier, module.path);
          if (path && !used.has(path)) {
            used.add(path);
            queue.push({ file: path, from: module.path, source: module.content, depth: depth + 1 });
            if (files.get(path) !== module.content) {
              files.set(path, module.content);
              writeFile(path, module.content);
              hasChanges = true;
            }
          }
        }
      }

      Array.from(files.keys()).filter((path) => !used.has(path)).forEach((path) => {
        files.delete(path);
        deleteFile(path);
        hasChanges = true;
      });
      return hasChanges;
    },
    /** The next load asks the controller for every module again. */
    reset: () => {
      answers = new Map();
    },
  };
};
