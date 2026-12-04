import { useTranslation } from 'react-i18next';
import type { MatterOutcome } from '@/stores/matter';
import { useTimes } from '../hooks';
import type { FabricLinesProps, FabricProps } from '../types';
import { fabricDisplayLabel, fabricVendor } from '../utils';
import { FabricAdvice } from './fabric-advice';
import { NamedLine } from './status-line';

export const FabricName = ({ fabric }: FabricProps) => {
  const { t } = useTranslation();
  return (
    <>
      <span className="matter-rowName">{fabricDisplayLabel(fabric, t)}</span>
      <span className="matter-rowLine">{fabricVendor(fabric)}</span>
    </>
  );
};

/** Read as the channels of a part are: the link by its words alone, the other two named. */
export const FabricLines = ({ fabric, now, onAdvice }: FabricLinesProps) => {
  const { t } = useTranslation();
  const { ago, span } = useTimes(now);
  const { link, parts, commands } = fabric.overview;

  const line = (name: string, status: MatterOutcome, words: string, isFirst = false) => {
    const advice = fabric.advice.filter((one) => one.line === name);
    return (
      <li className="matter-lineRow">
        <NamedLine
          status={status}
          name={t(`matter.labels.line-${name}`)}
          isFirst={isFirst}
          reason={status === 'error' ? words : undefined}
        >
          {words}
        </NamedLine>
        {advice.length > 0 && <FabricAdvice advice={advice} onAct={onAdvice} />}
      </li>
    );
  };

  return (
    <ul className="matter-lines">
      {line('link', link.status, t(`matter.labels.status-${link.word}`, {
        ago: Number.isFinite(link.since) ? span(link.since) : '',
      }), true)}
      {line('parts', parts.status, t(`matter.labels.follows-${parts.kind}`, {
        count: parts.followed, of: parts.of,
      }))}
      {line('commands', commands.status, commands.last_at === null
        ? t('matter.labels.commands-never')
        : ago(commands.last_at))}
    </ul>
  );
};
