import { editorProxy } from '@/services';
import { ErrorCode } from '@/utils/request';
import { getRuleTypes } from './api';
import type { LanguageService, LanguageServiceParams } from './language-service/types';

/** Returns null when there is nothing to check with, the editor works without the service too. */
export const loadLanguageService = async (
  params: Pick<LanguageServiceParams, 'path' | 'onImportsChange'>,
): Promise<LanguageService | null> => {
  try {
    // Without the types the heavy chunk is not needed either
    const types = await getRuleTypes();
    const { createLanguageService } = await import('./language-service');
    return createLanguageService({
      ...params,
      types,
      resolveModule: (from, specifier) => editorProxy.ResolveModule({ from, specifier }),
    });
  } catch (error) {
    if (error.status !== 404 && error.code !== ErrorCode.HTMLResponse) {
      console.warn('Failed to load the language service of the rules editor', error);
    }
    return null;
  }
};
