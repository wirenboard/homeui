import { UiKitContext } from '@wirenboard/ui-kit';
import { createElement } from 'react';

// Editors render into their own React roots, which don't inherit the UiKitProvider of the app,
// so its value (language and router link) is passed to them explicitly.
export const withUiKit = (uiKit, element) => (
  uiKit ? createElement(UiKitContext.Provider, { value: uiKit }, element) : element
);
