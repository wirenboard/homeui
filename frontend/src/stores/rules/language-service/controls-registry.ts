import type { ControlInfo } from './types';

/** Extends the empty WbControls of wb-rules.d.ts, as wb-rules itself does for the check on the controller. */
export const buildControlsRegistry = (controls: Iterable<ControlInfo>) => {
  const fields = Array.from(controls)
    .filter(({ declaredType, isSystem }) => !isSystem && declaredType)
    .map(({ id, declaredType }) => `  ${JSON.stringify(id)}: ${JSON.stringify(declaredType)};\n`);
  return `interface WbControls {\n${fields.join('')}}\n`;
};
