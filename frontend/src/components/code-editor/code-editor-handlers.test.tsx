// @vitest-environment happy-dom
import { EditorView } from '@codemirror/view';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { CodeEditor } from './code-editor';
import type { CodeEditorProps } from './types';

vi.mock('@/stores/ui', () => ({ uiStore: { resolvedTheme: 'light' } }));

describe('CodeEditor handlers', () => {
  let view: EditorView;
  const onReconfigure = vi.fn();
  const extensions = [EditorView.updateListener.of(({ transactions }) => {
    if (transactions.some(({ reconfigured }) => reconfigured)) {
      onReconfigure();
    }
  })];

  const renderEditor = async (props: Partial<CodeEditorProps>) => {
    const getElement = (others: Partial<CodeEditorProps>) => (
      <CodeEditor
        text={'one\ntwo\nthree'}
        extensions={extensions}
        onChange={vi.fn()}
        onCreateEditor={(value) => {
          view = value;
        }}
        {...others}
      />
    );
    const { rerender } = render(getElement(props));
    await waitFor(() => expect(view).toBeDefined());
    return (others: Partial<CodeEditorProps>) => rerender(getElement(others));
  };

  beforeEach(() => {
    vi.clearAllMocks();
    view = undefined;
  });

  test('new handlers are used without reconfiguring the editor', async () => {
    const old = { onChange: vi.fn(), onSave: vi.fn() };
    const current = { onChange: vi.fn(), onSave: vi.fn() };
    const rerender = await renderEditor(old);
    onReconfigure.mockClear();
    rerender(current);

    view.dispatch({ changes: { from: 0, insert: 'a' } });
    fireEvent.keyDown(view.contentDOM, { key: 's', ctrlKey: true });

    expect(current.onChange).toHaveBeenCalledWith('aone\ntwo\nthree');
    expect(current.onSave).toHaveBeenCalledTimes(1);
    expect(old.onChange).not.toHaveBeenCalled();
    expect(old.onSave).not.toHaveBeenCalled();
    expect(onReconfigure).not.toHaveBeenCalled();
  });

  test('the caret is placed at the line with the error', async () => {
    await renderEditor({ errorLines: [3] });
    expect(view.state.selection.main.head).toBe(8);
  });

  test('an error line outside the text means the last line', async () => {
    await renderEditor({ errorLines: [30] });
    expect(view.state.selection.main.head).toBe(8);
  });
});
