import { getErrorLine, getFirstLine, isInRule, parseErrorLocations } from './error-location';

describe('parseErrorLocations', () => {
  test('reads every location with and without the column and the function', () => {
    const message = [
      'ReferenceError: foo is not defined',
      '    at /etc/wb-rules-modules/lib.mjs:3:7 (F)',
      'at /etc/wb-rules/sub/main.ts:12:1',
      'at /etc/wb-rules/old.js:4',
    ].join('\n');

    expect(parseErrorLocations(message)).toEqual([
      { path: '/etc/wb-rules-modules/lib.mjs', line: 3 },
      { path: '/etc/wb-rules/sub/main.ts', line: 12 },
      { path: '/etc/wb-rules/old.js', line: 4 },
    ]);
  });

  test('ignores a path inside the text of the message', () => {
    expect(parseErrorLocations('failed to read at /etc/foo.js:3 for some reason')).toEqual([]);
    expect(parseErrorLocations('at home:3')).toEqual([]);
  });

  test('keeps spaces and colons of the file name', () => {
    expect(parseErrorLocations('E\nat /etc/wb-rules/my rule:1.js:5:2')).toEqual([
      { path: '/etc/wb-rules/my rule:1.js', line: 5 },
    ]);
  });
});

test('isInRule compares whole path segments', () => {
  expect(isInRule({ path: '/etc/wb-rules/a.js', line: 1 }, 'a.js')).toBe(true);
  expect(isInRule({ path: '/etc/wb-rules/ba.js', line: 1 }, 'a.js')).toBe(false);
  expect(isInRule({ path: '/etc/wb-rules/sub/a.js', line: 1 }, 'sub/a.js')).toBe(true);
});

test('getFirstLine returns the text without the locations', () => {
  expect(getFirstLine('Error: x\nat /etc/wb-rules/a.js:1:1')).toBe('Error: x');
});

test('getErrorLine prefers the frame of the rule and never takes the one of a module', () => {
  expect(getErrorLine([{ name: 'lib.mjs', line: 3 }, { name: 'a.js', line: 7 }], 'a.js')).toBe(7);
  expect(getErrorLine([{ name: 'lib.mjs', line: 3 }], 'a.js')).toBeNull();
  expect(getErrorLine([{ name: '<anonymous>', line: 3 }], 'a.js')).toBe(3);
  expect(getErrorLine(undefined, 'a.js')).toBeNull();
});
