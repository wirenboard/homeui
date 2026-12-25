import { readFileSync } from 'fs';
import path from 'path';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { parse } from 'dotenv';
import { type ConfigEnv, loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { languagesPlugin } from './vite-plugin-languages.mts';
import { themesPlugin } from './vite-plugin-themes.mts';

export default defineConfig(({ mode }: ConfigEnv) => {
  const defaults = parse(readFileSync(path.resolve(import.meta.dirname, '.env.default')));
  const env = { ...defaults, ...loadEnv(mode, import.meta.dirname, '') };

  return {
    plugins: [
      react(),
      legacy({ modernPolyfills: true }),
      languagesPlugin(env.LANGUAGES),
      themesPlugin(env.THEMES),
    ] as any[],
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1100,
      minify: 'oxc' as const,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              // The styles override each other by order (normalize.css of glyphicons, then the package), which is
              // lost once they are split between lazy chunks. Only CSS: the JS stays with the pages using it.
              {
                name: 'ui-kit-styles',
                test: /[\\/](@wirenboard[\\/]ui-kit|glyphicons-only-bootstrap)[\\/].+\.css$/,
                priority: 40,
              },
              {
                name: 'react',
                test: /[\\/]node_modules[\\/](react|react-dom|mobx|mobx-react-lite)[\\/]/,
                priority: 30,
              },
              {
                name: 'react-ui-libs',
                test: /[\\/]node_modules[\\/](react-select|react-responsive)[\\/]/,
                priority: 20,
              },
              {
                name: 'codemirror',
                test: /[\\/]node_modules[\\/](@codemirror|@uiw)[\\/]/,
                priority: 13,
              },
              {
                name: 'jsoneditor',
                test: /[\\/]node_modules[\\/]@wirenboard[\\/]json-editor[\\/]/,
                priority: 12,
              },
              {
                name: 'lodash',
                test: /[\\/]node_modules[\\/]lodash[\\/]/,
                priority: 11,
              },
              {
                name: 'mqtt',
                test: /[\\/]node_modules[\\/](mqtt|mqtt-packet)[\\/]/,
                priority: 10,
              },
            ],
          },
        },
      },
    },
    define: {
      __APP_NAME__: JSON.stringify(env.APP_NAME || 'Wiren Board Web UI'),
      __APP_SHORT_NAME__: JSON.stringify(env.APP_SHORT_NAME || 'WB UI'),
      __LOGO__: JSON.stringify(env.LOGO || '/images/logo.svg'),
      __LOGO_COMPACT__: JSON.stringify(env.LOGO_COMPACT || '/images/logo-round.svg'),
      __HIDE_COMPACT_MENU__: env.HIDE_COMPACT_MENU === 'true',
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      port: 8080,
      open: true,
      proxy: controllerProxy(env.MQTT_BROKER_URI),
    },
    preview: {
      proxy: controllerProxy(env.MQTT_BROKER_URI),
    },
  };
});

function controllerProxy(target: string) {
  return {
    ['^/(fwupdate|auth|mqtt|device|diag|ui|api/https|api/check'
      + '|api/dashboards|api/fonts|fonts|api/integrations/alice|device-configurator|matter-bridge'
      + '|dali-images)']: {
      target,
      changeOrigin: true,
      ws: true,
    },
    '/api/terminal': {
      target,
      changeOrigin: true,
      ws: true,
    },
  };
}
