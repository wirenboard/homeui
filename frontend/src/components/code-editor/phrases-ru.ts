// CodeMirror looks its UI strings up by their English text (EditorState.phrases).
export const CodeEditorRussianPhrases: Record<string, string> = {
  // @codemirror/search: the Ctrl+F panel
  Find: 'Найти',
  Replace: 'Заменить на',
  next: 'далее',
  previous: 'назад',
  all: 'выделить все',
  'match case': 'учитывать регистр',
  regexp: 'рег. выражение',
  'by word': 'слово целиком',
  replace: 'заменить',
  'replace all': 'заменить все',
  close: 'закрыть',
  'current match': 'текущее совпадение',
  'on line': 'в строке',
  'replaced $ matches': 'заменено совпадений: $',
  'replaced match on line $': 'заменено совпадение в строке $',
  // @codemirror/search: the Ctrl+Alt+G panel
  'Go to line': 'Перейти к строке',
  go: 'перейти',
  // @codemirror/language: code folding
  'Fold line': 'Свернуть',
  'Unfold line': 'Развернуть',
  'folded code': 'свёрнутый код',
  unfold: 'развернуть',
  'Folded lines': 'Свёрнуты строки',
  'Unfolded lines': 'Развёрнуты строки',
  to: 'по',
  // @codemirror/autocomplete
  Completions: 'Варианты автодополнения',
  // @codemirror/lint
  Diagnostics: 'Диагностика',
  'No diagnostics': 'Нет сообщений диагностики',
  // @codemirror/commands
  'Selection deleted': 'Выделенный текст удалён',
  // @codemirror/view
  'Control character': 'Управляющий символ',
};
