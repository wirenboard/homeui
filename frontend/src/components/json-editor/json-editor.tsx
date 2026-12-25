import { useUiKit } from '@wirenboard/ui-kit';
import classNames from 'classnames';
import isEqual from 'lodash/isEqual';
import { observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import { useLayoutEffect, useRef, useState } from 'react';
import i18n from '@/i18n/config';
import { createJSONEditor } from './extensions/wb-json-editor';
import { type JsonEditorProps } from './types';
import './styles.css';

export const JsonEditor = observer((props: JsonEditorProps) => {
  const container = useRef<HTMLDivElement>(null);
  const uiKit = useUiKit();
  let jse = useRef(null);
  const stateRef = useRef(null);
  const [schema, setSchema] = useState(undefined);
  const [firstStart, setFirstStart] = useState(true);
  // The editor is not rebuilt when the channels change.
  // Its fields read them from this box to see the ones that arrive later.
  const [cells] = useState(() => observable.box(props.cells, { deep: false }));
  stateRef.current = firstStart;

  const constructEditor = (props) => {
    if (props.schema === undefined) {
      return undefined;
    }
    const editor = createJSONEditor(
      container.current,
      props.schema,
      props.data,
      i18n.language,
      props.root,
      () => cells.get(),
      uiKit,
    );
    editor.on('change', () => {
      if (props.onChange) {
        props.onChange(editor.getValue(), editor.validate(), stateRef.current);
      }
      if (stateRef.current) {
        setFirstStart(false);
      }
    });
    // json-editor can modify an internal schema object,
    // so store original one to recreate editor only on real schema change
    setSchema(props.schema);
    return editor;
  };

  useLayoutEffect(() => {
    runInAction(() => cells.set(props.cells));
    if (!jse.current) {
      jse.current = constructEditor(props);
    } else {
      if (isEqual(props.schema, schema)) {
        if (!isEqual(props.data, jse.current.getValue())) {
          jse.current.setValue(props.data);
        }
      } else {
        jse.current.destroy();
        jse.current = undefined;
        jse.current = constructEditor(props);
      }
    }
  });

  return <div ref={container} className={classNames('json-editor', props.className)} />;
});
