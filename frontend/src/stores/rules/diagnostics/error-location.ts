import { RULE_FILE_EXTENSION_RX } from '../rule-file-extension';
import type { RuleError } from '../types';
import type { ErrorLocation } from './types';

// wb-rules writes every place on its own line: "at /etc/wb-rules/foo.js:29:5 (F)"
const LOCATION_RX = /^[ \t]*at (\/.+?):(\d+)(?::\d+)?(?: \(.*\))?$/gm;

export const parseErrorLocations = (message: string): ErrorLocation[] => Array.from(
  message.matchAll(LOCATION_RX),
  ([, path, line]) => ({ path, line: Number(line) }),
);

/** The rules directory is not known here, so a place in "sub/foo.js" matches the rule "foo.js" too. */
export const isInRule = (location: ErrorLocation, rulePath: string) => location.path.endsWith(`/${rulePath}`);

export const getFirstLine = (message: string) => message.split('\n', 1)[0];

/** The line of the rule in the traceback of the Editor RPC. */
export const getErrorLine = (traceback: RuleError['traceback'], rulePath: string): number | null => {
  const [innermost] = traceback ?? [];
  // The innermost frame may belong to an imported module
  const frame = traceback?.find(({ name }) => name === rulePath)
    ?? (RULE_FILE_EXTENSION_RX.test(innermost?.name) ? null : innermost);
  return frame?.line ?? null;
};
