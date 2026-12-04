import { Link } from 'react-router-dom';
import type { ProblemLinesProps } from './types';
import './styles.css';

// Not Trans: the react-i18next mock of the tests drops its components, and the link would go untested.
const LINKED = /^(.*)<link>(.*)<\/link>(.*)$/s;

export const ProblemLines = ({ head, todo, to }: ProblemLinesProps) => {
  const [, before, inner, after] = LINKED.exec(todo) ?? [];
  return (
    <>
      <span className="matterBridge-problemHead">{head}</span>
      <span className="matterBridge-problemTodo">
        {inner === undefined ? todo : <>{before}{to === undefined ? inner : <Link to={to}>{inner}</Link>}{after}</>}
      </span>
    </>
  );
};
