import { autocompletion, CompletionContext, type CompletionSource, ifNotIn } from '@codemirror/autocomplete';
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
import { type DevicesStore } from '@/stores/devices';
import { getEnums } from './enums';
import { methods } from './methods';
import { snippets, snippetSource } from './snippets';
import type { AutocompleteOptions } from './types';

function mergeSources(sources: CompletionSource[]): CompletionSource {
  return async (context) => {
    for (const s of sources) {
      const result = await s(context);
      if (result) return result;
    }
    return null;
  };
}

const snippetLabels = new Set(snippets.map(({ label }) => label));

const withSnippets = (source: CompletionSource): CompletionSource => async (context) => {
  const result = await source(context);
  // The language service answers with an empty list where it has nothing to suggest
  if (!result?.options.length) {
    return null;
  }
  const isMember = context.state.sliceDoc(result.from - 1, result.from) === '.';
  return isMember ? result : {
    ...result,
    options: [...snippets, ...result.options.filter(({ label }) => !snippetLabels.has(label))],
  };
};

/** Suggests the controls of the device that a variable holds. */
const makeVariableControlSource = (typeSource: CompletionSource): CompletionSource => async (context) => {
  const before = context.matchBefore(/\.\s*getControl\(\s*['"][^'"]*$/);
  if (!before) {
    return null;
  }
  const nameStart = before.text.search(/['"]/) + 1;
  // Only an explicit request gets an answer right after the quote
  const result = await typeSource(new CompletionContext(context.state, context.pos, true, context.view));
  const options = (result?.options ?? [])
    // The language service returns the typed text itself when it doesn't know the controls
    .filter(({ label }) => label !== before.text.slice(nameStart))
    .map(({ label }) => ({ label, type: 'property' }));
  return options.length ? { from: before.from + nameStart, options } : null;
};

export const getExtensions = (
  devicesStore: DevicesStore,
  { isTypeScript = false, typeSource }: AutocompleteOptions = {},
) => {
  // The sources are created for every request, because the devices may appear after the editor is opened
  const autocomplete: CompletionSource = (context) => mergeSources([
    ...getEnums(devicesStore),
    ...(typeSource ? [makeVariableControlSource(typeSource)] : []),
    ifNotIn(['String', 'TemplateString'], mergeSources([
      ...(typeSource ? [withSnippets(typeSource)] : []),
      ...methods,
      snippetSource,
    ])),
  ])(context);

  return [
    autocompletion(),
    javascript({ jsx: false, typescript: isTypeScript }),
    javascriptLanguage.data.of({
      autocomplete,
    }),
  ];
};
