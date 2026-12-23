import vitest from '@vitest/eslint-plugin';
import baseConfig from '@wirenboard/eslint';
import reactConfig from '@wirenboard/eslint/react';

const getCustomConfig = (cfg, extraFiles = []) => {
  const customIgnores = [
    'src/custom.d.ts',
    'src/components/json-editor/extensions/*',
  ];
  const { files, ignores, ...rest } = cfg.at(0);

  return [{ ...rest, files: [...files, ...extraFiles], ignores: [...ignores, ...customIgnores] }];
};

export default [
  // The Vite configs are .mts, so that they load as ESM
  ...getCustomConfig(baseConfig, ['**/*.mts']),
  ...getCustomConfig(reactConfig),
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'src/test/**/*.ts'],
    ...vitest.configs.env,
  },
];
