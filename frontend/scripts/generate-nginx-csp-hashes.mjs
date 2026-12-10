#!/usr/bin/env node
// Fills @CSP_LEGACY_SCRIPT_HASHES@ in a packaged nginx config template with the sha256 hashes
// @vitejs/plugin-legacy currently emits for its inline bootstrap scripts (see the placeholder's
// own comment in backend/configs/.../nginx/default.conf.in), so the CSP header always matches
// whatever version of the plugin this build actually used. Invoked from backend/Makefile's
// install target, after the frontend's node_modules are installed but before the backend's own
// config files are installed.
import { readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { cspHashes } from '@vitejs/plugin-legacy';

export const PLACEHOLDER = '@CSP_LEGACY_SCRIPT_HASHES@';

export function renderCspHashes(template) {
  const occurrences = template.split(PLACEHOLDER).length - 1;
  if (occurrences === 0) {
    throw new Error(`missing the ${PLACEHOLDER} placeholder`);
  }
  // replaceAll would silently corrupt a second occurrence too (e.g. one left behind in a comment
  // explaining the placeholder) instead of just the real one in the CSP header.
  if (occurrences > 1) {
    throw new Error(`${PLACEHOLDER} appears ${occurrences} times, expected exactly once`);
  }
  const hashes = cspHashes.map((hash) => `'sha256-${hash}'`).join(' ');
  return template.replace(PLACEHOLDER, hashes);
}

function main() {
  const [templatePath, outputPath] = process.argv.slice(2);
  if (!templatePath || !outputPath) {
    console.error('Usage: generate-nginx-csp-hashes.mjs <template> <output>');
    process.exit(1);
  }
  try {
    writeFileSync(outputPath, renderCspHashes(readFileSync(templatePath, 'utf8')));
  } catch (e) {
    console.error(`${templatePath}: ${e.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main();
}
