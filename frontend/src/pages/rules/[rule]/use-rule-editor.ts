import type { EditorView } from '@codemirror/view';
import { comparer, reaction } from 'mobx';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProblemsCount } from '@/components/code-editor';
import { refreshLint } from '@/components/code-editor/lint-refresh';
import { goToProblem, problemList } from '@/components/code-editor/problem-list';
import { problems } from '@/components/code-editor/problems';
import { devicesStore } from '@/stores/devices';
import { rulesStore } from '@/stores/rules';
import { getExtensions } from '@/stores/rules/autocomplete';
import { getControllerDiagnostics, ruleDiagnosticsStore } from '@/stores/rules/diagnostics';
import { buildControlsRegistry } from '@/stores/rules/language-service/controls-registry';
import type { LanguageService } from '@/stores/rules/language-service/types';
import { loadLanguageService } from '@/stores/rules/load-language-service';
import { getRuleFileExtension, TS_RULE_FILE_EXTENSION_RX } from '@/stores/rules/rule-file-extension';
import { ProblemsTab } from './problems-tab';
import type { RuleEditor, RuleEditorParams } from './types';

const REFRESH_DELAY = 300;
const REGISTRY_DELAY = 1000;
const NO_PROBLEMS: ProblemsCount = { errors: 0, total: 0 };

export const useRuleEditor = ({ path, fileName, isLoaded }: RuleEditorParams): RuleEditor => {
  const view = useRef<EditorView>(null);
  const [languageService, setLanguageService] = useState<LanguageService | null>(null);
  const [problemsCount, setProblemsCount] = useState(NO_PROBLEMS);
  const [problemsTab] = useState(() => new ProblemsTab((problem) => goToProblem(view.current, problem)));
  const isTypeScript = TS_RULE_FILE_EXTENSION_RX.test(fileName);
  // The name of a new rule changes while it is being typed
  const servicePath = path || `new${getRuleFileExtension(fileName)}`;

  const refresh = () => {
    if (view.current) {
      refreshLint(view.current);
    }
  };

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    problemsTab.open();
    return () => problemsTab.setProblems([]);
  }, [isLoaded, path]);

  useEffect(() => () => problemsTab.close(), []);

  useEffect(() => {
    if (!isLoaded || !path) {
      return;
    }
    ruleDiagnosticsStore.open(rulesStore.rule);
    return () => {
      ruleDiagnosticsStore.close();
      setProblemsCount(NO_PROBLEMS);
    };
  }, [isLoaded, path]);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    let isActive = true;
    void loadLanguageService({ path: servicePath, onImportsChange: refresh })
      .then((service) => isActive && setLanguageService(service));
    return () => {
      isActive = false;
      setLanguageService(null);
    };
  }, [isLoaded, servicePath]);

  useEffect(() => {
    if (!languageService) {
      return;
    }
    return reaction(
      () => buildControlsRegistry(devicesStore.cells.values()),
      (declaration) => {
        languageService.setControlsRegistry(declaration);
        refresh();
      },
      { delay: REGISTRY_DELAY, fireImmediately: true },
    );
  }, [languageService]);

  useEffect(
    () => reaction(() => ruleDiagnosticsStore.revision, () => languageService?.reloadImports()),
    [languageService],
  );

  useEffect(
    () => reaction(() => ruleDiagnosticsStore.report, refresh, { delay: REFRESH_DELAY, equals: comparer.structural }),
    [],
  );

  const extensions = useMemo(() => [
    ...getExtensions(devicesStore, { isTypeScript, typeSource: languageService?.completionSource }),
    ...(languageService?.extensions ?? []),
    problems({
      getDiagnostics: (state) => {
        const diagnostics = languageService?.getDiagnostics() ?? [];
        return [...diagnostics, ...getControllerDiagnostics(state, ruleDiagnosticsStore.report, diagnostics)];
      },
      onCountChange: setProblemsCount,
    }),
    problemList({
      onChange: (list) => problemsTab.setProblems(list),
      onToggle: () => problemsTab.toggle(),
    }),
  ], [isTypeScript, languageService]);

  return {
    extensions,
    problemsCount,
    setView: (value) => {
      view.current = value;
    },
    toggleProblems: () => problemsTab.toggle(),
  };
};
