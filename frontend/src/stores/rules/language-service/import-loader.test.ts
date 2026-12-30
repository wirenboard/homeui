import { createImportLoader, getImportSpecifiers } from './import-loader';
import type { ModuleResolver } from './types';

describe('getImportSpecifiers', () => {
  test('finds every form of import and skips comments and strings', () => {
    expect(getImportSpecifiers([
      'import a from "x"; import "./y"; export * from "../up";',
      'import type { T } from "types"; const d = await import("dyn");',
      '// import no from "commented"',
      'const s = \'import z from "str"\';',
    ].join('\n'))).toEqual(['x', './y', '../up', 'types', 'dyn']);
  });

  test('skips the paths in require(), they are resolved in another way', () => {
    expect(getImportSpecifiers('require("mod"); require("./rel"); require( \'/abs.js\' );')).toEqual(['mod']);
  });
});

describe('createImportLoader', () => {
  const modules: Record<string, { path: string; content: string }> = {
    'sub/rule.ts ./near.ts': { path: '/etc/wb-rules/sub/near.ts', content: 'import "../up"' },
    '/etc/wb-rules/sub/near.ts ../up': { path: '/etc/wb-rules/up.js', content: '' },
    'sub/rule.ts test/lib': { path: '/usr/share/wb-rules-modules/test/lib.js', content: 'import "./util"' },
    '/usr/share/wb-rules-modules/test/lib.js ./util': {
      path: '/usr/share/wb-rules-modules/test/util.js',
      content: 'import "./lib"',
    },
    '/usr/share/wb-rules-modules/test/util.js ./lib': {
      path: '/usr/share/wb-rules-modules/test/lib.js',
      content: 'import "./util"',
    },
  };
  const resolveModule = vi.fn(async (from: string, specifier: string) => {
    const module = modules[`${from} ${specifier}`];
    if (!module) {
      throw new Error('not found');
    }
    return module;
  });

  const create = (resolver: ModuleResolver = resolveModule) => {
    const files: Record<string, string> = {};
    const { load, reset } = createImportLoader({
      rootFile: '/sub/rule.ts',
      rulePath: 'sub/rule.ts',
      resolveModule: resolver,
      writeFile: (path, content) => {
        files[path] = content;
      },
      deleteFile: (path) => {
        delete files[path];
      },
    });
    return { files, load, reset };
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('puts the files where the compiler looks for them', async () => {
    const { files, load } = create();
    expect(await load('import "./near.ts"; import "test/lib"; import "none"')).toBe(true);
    expect(Object.keys(files)).toEqual([
      '/sub/near.ts', '/wb-rules-modules/test/lib.js', '/up.js', '/wb-rules-modules/test/util.js',
    ]);
  });

  test('asks for every import once', async () => {
    const { load } = create();
    await load('import "none"; import "test/lib"');
    const count = resolveModule.mock.calls.length;
    expect(await load('import "none"; import "test/lib"; let a')).toBe(false);
    expect(resolveModule).toHaveBeenCalledTimes(count);
  });

  test('keeps absolute paths and unusual names', async () => {
    const { files, load } = create(async (from, specifier) => ({
      path: specifier.startsWith('/') ? specifier : '/etc/wb-rules/sub/my lib#1.js', content: '',
    }));
    await load('import "/etc/x.js"; import "./my lib#1"');
    expect(Object.keys(files)).toEqual(['/etc/x.js', '/sub/my lib#1.js']);
  });

  test('removes a module that is no longer imported', async () => {
    const { files, load } = create();
    await load('import "test/lib"; import "./near.ts"');
    expect(await load('import "./near.ts"')).toBe(true);
    expect(Object.keys(files)).toEqual(['/sub/near.ts', '/up.js']);
  });

  test('takes the changed modules after a reset', async () => {
    let content = 'old';
    const { files, load, reset } = create(async () => ({ path: '/etc/wb-rules/sub/a.js', content }));
    await load('import "./a"');
    content = 'new';
    expect(await load('import "./a"')).toBe(false);
    reset();
    expect(await load('import "./a"')).toBe(true);
    expect(files).toEqual({ '/sub/a.js': 'new' });
  });

  test('asks again after a lost connection', async () => {
    const resolver = vi.fn(async () => ({ path: '/etc/wb-rules/sub/a.js', content: '' }));
    resolver.mockRejectedValueOnce({ data: 'MqttConnectionError' });
    const { load } = create(resolver);
    expect(await load('import "./a"')).toBe(false);
    expect(await load('import "./a"')).toBe(true);
  });

  test('an outdated load does not remove the files of the newer one', async () => {
    const answers: (() => void)[] = [];
    const { files, load } = create((from, specifier) => new Promise((resolve) => {
      answers.push(() => resolve({ path: `/etc/wb-rules/sub/${specifier.slice(2)}.js`, content: '' }));
    }));
    const outdated = load('import "./a"');
    const current = load('import "./b"');
    answers[1]();
    await current;
    answers[0]();
    expect(await outdated).toBe(false);
    expect(Object.keys(files)).toEqual(['/sub/b.js']);
  });

  test('stops at the file limit', async () => {
    const resolver = vi.fn(async (from: string, specifier: string) => ({ path: `/m/${specifier}.js`, content: '' }));
    const { files, load } = create(resolver);
    await load(Array.from({ length: 60 }, (_, index) => `import "m${index}";`).join(''));
    expect(Object.keys(files)).toHaveLength(50);
  });

  test('stops at the depth limit', async () => {
    let index = 0;
    const endless = vi.fn(async () => {
      index += 1;
      return { path: `/etc/wb-rules-modules/m${index}.js`, content: `import "m${index + 1}"` };
    });
    await create(endless).load('import "m1"');
    expect(endless).toHaveBeenCalledTimes(8);
  });

  test('does not wait for a silent controller', async () => {
    vi.useFakeTimers();
    const loaded = create(() => new Promise(() => {})).load('import "a"; import "b"');
    await vi.advanceTimersByTimeAsync(5000);
    await expect(loaded).resolves.toBe(false);
    vi.useRealTimers();
  });
});
