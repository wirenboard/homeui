import { readFileSync } from 'fs';
import path from 'path';
import { cspHashes } from '@vitejs/plugin-legacy';
import { PLACEHOLDER, renderCspHashes } from './generate-nginx-csp-hashes.mjs';

const TEMPLATE_PATH = path.resolve(
  __dirname,
  '../../backend/configs/usr/share/wb-mqtt-homeui/nginx/default.conf.in',
);

describe('generate-nginx-csp-hashes', () => {
  test('fills the placeholder with the currently installed @vitejs/plugin-legacy hashes', () => {
    const expected = cspHashes.map((hash) => `'sha256-${hash}'`).join(' ');
    expect(renderCspHashes(`script-src 'self' ${PLACEHOLDER};`)).toBe(`script-src 'self' ${expected};`);
  });

  test('throws when the input has no placeholder', () => {
    expect(() => renderCspHashes('script-src \'self\';')).toThrow(PLACEHOLDER);
  });

  test('throws instead of silently replacing a second occurrence (e.g. one left in a comment)', () => {
    expect(() => renderCspHashes(`# see ${PLACEHOLDER}\nscript-src 'self' ${PLACEHOLDER};`)).toThrow(PLACEHOLDER);
  });

  test('the shipped nginx template contains exactly one placeholder', () => {
    const template = readFileSync(TEMPLATE_PATH, 'utf8');
    expect(template).toContain(PLACEHOLDER);
    expect(template.split(PLACEHOLDER)).toHaveLength(2);
  });
});
