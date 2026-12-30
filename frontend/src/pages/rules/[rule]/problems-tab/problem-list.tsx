import { Icon } from '@wirenboard/ui-kit';
import { DangerIcon, WarnIcon } from '@wirenboard/ui-kit/icons';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import { useTranslation } from 'react-i18next';
import type { ProblemListProps } from './types';
import './styles.css';

export const ProblemList = observer(({ tab }: ProblemListProps) => {
  const { t } = useTranslation();

  if (!tab.problems.length) {
    return <div className="ruleProblems-empty">{t('rules.problems.empty')}</div>;
  }

  return (
    <div className="consolePanel-content">
      <ul className="ruleProblems-list">
        {tab.problems.map((problem, index) => (
          <li key={index}>
            <button
              type="button"
              className={classNames('ruleProblems-row', { 'ruleProblems-rowCurrent': problem.isCurrent })}
              onClick={() => tab.select(problem)}
            >
              <Icon
                icon={problem.severity === 'error' ? DangerIcon : WarnIcon}
                className={problem.severity === 'error' ? 'ruleProblems-error' : 'ruleProblems-warning'}
                label={t(problem.severity === 'error' ? 'rules.problems.error' : 'rules.problems.warning')}
              />
              <span className="ruleProblems-line">{problem.line}</span>
              <span className="ruleProblems-message">{problem.message}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
