import type { Diagnostic } from '@codemirror/lint';
import type { EditorState } from '@codemirror/state';
import type { RuleCheckDiagnostic } from '../types';
import type { ControllerReport } from './types';

// The editor keeps the files of these directories in "/" and "/wb-rules-modules"
const CONTROLLER_ROOT_RX = /"(\/etc\/wb-rules|\/etc|\/usr\/share)(?=\/)/g;

const withoutRoot = (message: string) => message.replace(CONTROLLER_ROOT_RX, '"');

/** `shown` are the diagnostics already in the editor: the controller often reports the same. */
export const getControllerDiagnostics = (
  state: EditorState,
  { savedContent, loadError, checkDiagnostics, runtimeErrors }: ControllerReport,
  shown: Diagnostic[],
): Diagnostic[] => {
  const { doc } = state;
  // The line numbers refer to the saved file
  if (savedContent === null || !doc.eq(state.toText(savedContent))) {
    return [];
  }

  const getMessages = (diagnostics: Diagnostic[], line: number) => diagnostics
    .filter(({ from }) => doc.lineAt(from).number === line)
    .map(({ message }) => message);

  const toDiagnostic = (
    { line, column, severity = 'error', message }: Partial<RuleCheckDiagnostic>,
  ): Diagnostic => {
    const { from, to, text } = doc.line(line);
    return {
      from: Math.min(from + (column ? column - 1 : text.search(/\S|$/)), to),
      to,
      severity,
      message,
    };
  };

  const isInDocument = ({ line }: { line: number }) => line >= 1 && line <= doc.lines;

  const diagnostics = checkDiagnostics
    .filter(isInDocument)
    .filter(({ line, message }) => !getMessages(shown, line)
      .some((item) => withoutRoot(item).startsWith(withoutRoot(message))))
    .map(toDiagnostic);

  [loadError, ...runtimeErrors].filter((error) => error && isInDocument(error)).forEach((error) => {
    // The same mistake of the compiler, but wb-rules may add a prefix to its message
    const isRepeated = getMessages([...shown, ...diagnostics], error.line).some((item) => item.startsWith(error.message)
      || item.endsWith(error.message) || error.message.endsWith(item));
    if (!isRepeated) {
      diagnostics.push(toDiagnostic(error));
    }
  });

  return diagnostics;
};
