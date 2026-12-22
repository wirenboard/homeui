declare module '*.svg' {
  import { FC, SVGProps } from 'react';

  interface CustomSVGProps extends SVGProps<SVGSVGElement> {
    title?: string;
    className?: string;
  }

  export const ReactComponent: FC<CustomSVGProps>;
  const src: FC<CustomSVGProps>;
  export default src;
}

declare module '*.css' {}

declare module 'virtual:languages' {
  const languages: import('@/i18n/types').Language[];
  export default languages;
}

declare module 'virtual:themes' {
  const themes: import('@/stores/ui/types').Theme[];
  export default themes;
}

// json-editor reads window.DOMPurify to render HTML in descriptions.
interface Window {
  DOMPurify: typeof import('dompurify').default;
}

declare const __HIDE_COMPACT_MENU__: boolean;
declare const __LOGO__: string;
declare const __LOGO_COMPACT__: string;
declare const __APP_NAME__: string;
declare const __APP_SHORT_NAME__: string;

// JSON.parse source text access (ES2026), polyfilled by core-js for older browsers
interface JSON {
  parse(text: string, reviver?: import('@/utils/types').JsonReviver): any;
  rawJSON(text: string): import('@/utils/types').RawJson;
}
