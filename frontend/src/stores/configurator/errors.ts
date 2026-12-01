import { SCHEMA_VERSION } from './model';

export class ConfigParseError extends Error {
  constructor(public path: string) {
    super(path);
  }
}

export class ConfigFormatError extends Error {}

export class ConfigVersionError extends Error {
  constructor(public version: string, public expected: string, public path?: string) {
    super(`${version} != ${expected}`);
  }
}

export class ConverterVersionError extends Error {
  constructor(public expected: string) {
    super(`${SCHEMA_VERSION} != ${expected}`);
  }
}

export class ConfigInvalidError extends Error {
  constructor(public path: string, public reason: string) {
    super(reason);
  }
}
