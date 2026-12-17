// @vitest-environment happy-dom
import { type EditorView } from '@codemirror/view';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { CodeEditor } from './code-editor';

const i18nMock = vi.hoisted(() => ({ language: 'en', listeners: new Set<() => void>() }));

// Like the real hook, re-renders its component when the language changes.
vi.mock('react-i18next', async () => {
  const { useEffect, useReducer } = await import('react');
  return {
    useTranslation: () => {
      const [, rerender] = useReducer((count: number) => count + 1, 0);
      useEffect(() => {
        i18nMock.listeners.add(rerender);
        return () => {
          i18nMock.listeners.delete(rerender);
        };
      }, []);
      return { t: (key: string) => key, i18n: i18nMock };
    },
  };
});
vi.mock('@/stores/ui', () => ({ uiStore: { resolvedTheme: 'light' } }));

const changeLanguage = (language: string) => act(() => {
  i18nMock.language = language;
  i18nMock.listeners.forEach((listener) => listener());
});

// Stable, so that only a language change can re-run the editor's extensions effect.
const extensions = [];

const renderEditor = () => {
  let editorView: EditorView;
  render(
    <CodeEditor
      text=""
      extensions={extensions}
      onChange={vi.fn()}
      onCreateEditor={(view) => {
        editorView = view;
      }}
    />,
  );
  return () => editorView;
};

describe('CodeEditor phrases', () => {
  test('in Russian, CodeMirror UI strings (e.g. the search panel) come translated', async () => {
    i18nMock.language = 'ru';
    const getView = renderEditor();

    await waitFor(() => expect(getView().state.phrase('Find')).toBe('Найти'));
    expect(getView().state.phrase('replace all')).toBe('заменить все');
  });

  test('in English, CodeMirror keeps its built-in strings', async () => {
    i18nMock.language = 'en';
    const getView = renderEditor();

    await waitFor(() => expect(getView()).toBeDefined());
    expect(getView().state.phrase('Find')).toBe('Find');
  });

  test('an open editor looks its strings up in the new language after a UI language change', async () => {
    i18nMock.language = 'en';
    const getView = renderEditor();
    await waitFor(() => expect(getView()).toBeDefined());

    changeLanguage('ru');
    await waitFor(() => expect(getView().state.phrase('Find')).toBe('Найти'));

    changeLanguage('en');
    await waitFor(() => expect(getView().state.phrase('Find')).toBe('Find'));
  });
});

describe('CodeEditor undo', () => {
  // Breaks silently when npm installs a second @codemirror/state for @codemirror/commands.
  test('Ctrl+Z reverts a typed edit', async () => {
    const getView = renderEditor();
    await waitFor(() => expect(getView()).toBeDefined());

    getView().dispatch({ changes: { from: 0, insert: 'abc' } });
    fireEvent.keyDown(getView().contentDOM, { key: 'z', ctrlKey: true });

    expect(getView().state.doc.toString()).toBe('');
  });
});
