// The extensions wb-rules accepts since version 4, before it was only .js
export const RULE_FILE_EXTENSION_RX = /\.[mc]?[jt]s$/;
export const TS_RULE_FILE_EXTENSION_RX = /\.[mc]?ts$/;

export const getRuleFileExtension = (name: string) => name.match(RULE_FILE_EXTENSION_RX)?.[0] ?? '.js';
