import { EditorState } from '@codemirror/state';
import { type EditorView, keymap, lineNumbers } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import { observer } from 'mobx-react-lite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLanguage } from '@/i18n/languages';
import { uiStore } from '@/stores/ui';
import { type CodeEditorProps } from './types';
import './styles.css';

export const CodeEditor = observer(({
  text,
  errorLines,
  autoFocus,
  extensions = [],
  basicSetup,
  onChange,
  onSave,
  onCreateEditor,
}: CodeEditorProps) => {
  const [allExtensions, setAllExtensions] = useState([]);
  const { i18n } = useTranslation();
  const { codeEditorPhrases } = getLanguage(i18n.language);
  // New handlers must not reconfigure the editor: that restarts its plugins on every keystroke
  const handlers = useRef({ onChange, onSave });
  handlers.current = { onChange, onSave };
  const hasSave = !!onSave;
  const handleChange = useCallback((value: string) => handlers.current.onChange(value), []);

  const onEditorReInit = (view: EditorView, state: EditorState) => {
    if (errorLines?.length) {
      view.dispatch({
        selection: { anchor: state.doc.line(Math.min(errorLines[0], state.doc.lines)).from },
        scrollIntoView: true,
      });
    }

    onCreateEditor?.(view, state);
  };

  useEffect(() => {
    const settedExtensions = [...extensions, lineNumbers()];

    if (codeEditorPhrases) {
      settedExtensions.push(EditorState.phrases.of(codeEditorPhrases));
    }

    if (hasSave) {
      settedExtensions.push(
        keymap.of([
          {
            key: 'Mod-s',
            run: () => {
              handlers.current.onSave();
              return true;
            },
          },
        ]),
      );
    }

    setAllExtensions(settedExtensions);
  }, [extensions, hasSave, codeEditorPhrases]);

  return (
    <CodeMirror
      theme={uiStore.resolvedTheme as 'dark' | 'light'}
      style={{ height: '100%' }}
      value={text}
      height="100%"
      autoFocus={autoFocus}
      extensions={allExtensions}
      basicSetup={basicSetup}
      onCreateEditor={onEditorReInit}
      onChange={handleChange}
    />
  );
});
