import type { CompletionSource } from '@codemirror/autocomplete';
import type { VirtualTypeScriptEnvironment } from '@typescript/vfs';
import ts from 'typescript';
import type { SymbolInfo } from './types';

export const renderSymbolInfo = ({ displayParts, documentation }: SymbolInfo) => {
  const dom = document.createElement('div');
  dom.className = 'codeEditor-symbolInfo';
  dom.textContent = [displayParts, documentation]
    .map((parts) => ts.displayPartsToString(parts))
    .filter(Boolean)
    .join('\n\n');
  return dom;
};

/** Adds the signature and the documentation, requested only for the highlighted option. */
export const withSymbolInfo = (
  source: CompletionSource,
  { languageService }: VirtualTypeScriptEnvironment,
  file: string,
): CompletionSource => async (context) => {
  const result = await source(context);
  return result && {
    ...result,
    options: result.options.map((option) => ({
      ...option,
      info: () => {
        const details = languageService.getCompletionEntryDetails(
          file, context.pos, option.label, {}, undefined, undefined, undefined,
        );
        return details ? renderSymbolInfo(details) : null;
      },
    })),
  };
};
