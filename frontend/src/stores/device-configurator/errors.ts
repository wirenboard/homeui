import { SCHEMA_VERSION } from './model';
import type { AdapterExposure } from './types';

// Config not saved; outcome lists the adapters that took the switches before the file write failed.
export class ConfigSaveError extends Error {
  constructor(message: string, public outcome?: AdapterExposure[]) {
    super(message);
  }
}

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

export class BackendVersionError extends Error {
  constructor(public expected: string) {
    super(`${SCHEMA_VERSION} != ${expected}`);
  }
}

export class ConfigInvalidError extends Error {
  constructor(public path: string, public reason: string) {
    super(reason);
  }
}
