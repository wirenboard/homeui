import { useTranslation } from 'react-i18next';
import type { MatterBridgeOutcome } from '@/stores/matter-bridge';
import { useTimes } from '../../hooks';
import { fabricDisplayLabel, fabricVendor } from '../../utils';
import { NamedLine } from '../common';
import { FabricAdvice } from './fabric-advice';
import type { FabricLinesProps, FabricProps } from './types';

export const FabricName = ({ fabric }: FabricProps) => {
  const { t } = useTranslation();
  return (
    <>
      <span className="matterBridge-rowName">{fabricDisplayLabel(fabric, t)}</span>
      <span className="matterBridge-rowLine">{fabricVendor(fabric)}</span>
    </>
  );
};

export const FabricLines = ({ fabric, now, onAdviceAction }: FabricLinesProps) => {
  const { t } = useTranslation();
  const { ago, span } = useTimes(now);
  const { link, parts, commands } = fabric.overview;

  const line = (name: string, status: MatterBridgeOutcome, words: string, isFirst = false) => {
    const advice = fabric.advice.filter((one) => one.line === name);
    return (
      <li className="matterBridge-lineRow">
        <NamedLine
          status={status}
          name={t(`matter-bridge.labels.line-${name}`)}
          isFirst={isFirst}
          reason={status === 'error' ? words : undefined}
        >
          {words}
        </NamedLine>
        {advice.length > 0 && <FabricAdvice advice={advice} onAdviceAction={onAdviceAction} />}
      </li>
    );
  };

  return (
    <ul className="matterBridge-lines">
      {line('link', link.status, t(`matter-bridge.labels.status-${link.word}`, {
        ago: Number.isFinite(link.since) ? span(link.since) : '',
      }), true)}
      {line('parts', parts.status, t(`matter-bridge.labels.follows-${parts.kind}`, {
        count: parts.followed, of: parts.of,
      }))}
      {line('commands', commands.status, commands.last_at === null
        ? t('matter-bridge.labels.commands-never')
        : ago(commands.last_at))}
    </ul>
  );
};
