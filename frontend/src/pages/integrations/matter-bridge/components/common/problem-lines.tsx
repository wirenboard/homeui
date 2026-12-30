import { Link } from 'react-router-dom';
import type { ProblemLinesProps } from './types';
import './styles.css';

// Find <link> by hand, not with Trans: the test i18n mock drops Trans components, so the link would go untested.
const LINKED = /^(.*)<link>(.*)<\/link>(.*)$/s;

export const ProblemLines = ({
  head, todo, to, list, after,
}: ProblemLinesProps) => {
  const [, beforeLink, inner, afterLink] = LINKED.exec(todo) ?? [];
  return (
    <>
      <span className="matterBridge-problemHead">{head}</span>
      <span className="matterBridge-problemTodo">
        {inner === undefined
          ? todo
          : <>{beforeLink}{to === undefined ? inner : <Link to={to}>{inner}</Link>}{afterLink}</>}
      </span>
      {list && (
        <>
          <span className="matterBridge-problemTodo">{list.head}</span>
          <ul className="matterBridge-problemList">
            {list.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </>
      )}
      {after && <span className="matterBridge-problemTodo">{after}</span>}
    </>
  );
};
