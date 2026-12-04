import { Link } from 'react-router-dom';
import type { ProblemLinesProps } from '../types';

// Not Trans: the mock of react-i18next in the tests drops its components, and the link
// would go untested.
const LINKED = /^(.*)<link>(.*)<\/link>(.*)$/s;

/**
 * A problem over the page in two lines: what happened, and what to do - with the way there,
 * when there is a page to go to.
 */
export const ProblemLines = ({ head, todo, to }: ProblemLinesProps) => {
  const [, before, inner, after] = LINKED.exec(todo) ?? [];
  return (
    <>
      <span className="matter-problemHead">{head}</span>
      <span className="matter-problemTodo">
        {inner === undefined ? todo : <>{before}{to === undefined ? inner : <Link to={to}>{inner}</Link>}{after}</>}
      </span>
    </>
  );
};
