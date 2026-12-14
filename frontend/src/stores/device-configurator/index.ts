import ConfiguratorStore, {
  ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, BackendVersionError,
} from './configurator-store';

const configuratorStore = new ConfiguratorStore();

export {
  ConfiguratorStore, ConfigFormatError, ConfigInvalidError, ConfigParseError, ConfigVersionError, BackendVersionError,
  configuratorStore
};
export {
  CHANNEL_CLASSES, classify, DEVICE_TYPES, findType, hasUnit, primaryRole, rebind, typeRoles, ROLES,
  TYPE_CATEGORIES
} from './catalog';
export { checkConfig } from './api';
export { MAX_PARTS, MAX_PARTS_TOTAL, MAX_SAME_TYPE } from './model';
export { inheritedName, isUnnamed, rowKey, rowName, rowProperties, splitKey, topicOf, unnamedRows } from './model';
export { sortZones, zoneNameError } from './zones';
export {
  recipeModelTitle, recipeRows, recipeSkipped, recipeSplit
} from './recipes';
export type * from './types';
