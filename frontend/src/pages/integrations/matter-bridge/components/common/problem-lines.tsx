import { Link } from 'react-router-dom';
import type { ProblemLinesProps } from './types';
import './styles.css';

// Find <link> by hand, not with Trans: the test i18n mock drops Trans components, so the link would go untested.
const LINKED = /^(.*)<link>(.*)<\/link>(.*)$/s;

export const ProblemLines = ({ head, todo, to, list, advice }: ProblemLinesProps) => {
  const [, before, inner, after] = LINKED.exec(todo) ?? [];
  return (
    <>
      <span className="matterBridge-problemHead">{head}</span>
      <span className="matterBridge-problemTodo">
        {inner === undefined ? todo : <>{before}{to === undefined ? inner : <Link to={to}>{inner}</Link>}{after}</>}
      </span>
      {list && (
        <>
          <span className="matterBridge-problemListHead">{list.head}</span>
          <ul className="matterBridge-problemList">
            {list.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </>
      )}
      {advice && <span className="matterBridge-problemAdvice">{advice}</span>}
    </>
  );
};
