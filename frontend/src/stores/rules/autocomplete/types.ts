import type { CompletionSource } from '@codemirror/autocomplete';

export interface AutocompleteOptions {
  isTypeScript?: boolean;
  /** Completions of the language service. */
  typeSource?: CompletionSource;
}
