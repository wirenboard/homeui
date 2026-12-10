import { useTranslation } from 'react-i18next';
import { Tag } from '@/components/tag';
import type { MatterBridgeOutcome } from '@/stores/matter-bridge';
import { useTimes } from '../../hooks';
import { fabricDisplayLabel, fabricVendor } from '../../utils';
import { StatusLine } from '../common';
import { FabricAdvice } from './fabric-advice';
import type { FabricLinesProps, FabricProps } from './types';

const TAG_OF: Record<MatterBridgeOutcome, 'success' | 'warn' | 'gray'> = { ok: 'success', error: 'warn', off: 'gray' };

export const FabricName = ({ fabric }: FabricProps) => {
  const { t } = useTranslation();
  return (
    <>
      <span className="matterBridge-rowName">{fabricDisplayLabel(fabric, t)}</span>
      <span className="matterBridge-rowLine">{fabricVendor(fabric)}</span>
    </>
  );
};

const Advice = ({ fabric, line, onAdviceAction }: FabricLinesProps & { line: string }) => {
  const advice = fabric.advice.filter((one) => one.line === line);
  return advice.length > 0 ? <FabricAdvice advice={advice} onAdviceAction={onAdviceAction} /> : null;
};

export const FabricStatus = ({ fabric, now, onAdviceAction }: FabricLinesProps) => {
  const { t } = useTranslation();
  const { ago, span } = useTimes(now);
  const { link } = fabric.overview;
  return (
    <div className="matterBridge-fabricStatus">
      <span className="matterBridge-lineRow">
        <Tag variant={TAG_OF[link.status]}>
          {t(`matter-bridge.labels.status-${link.kind}`, { ago: Number.isFinite(link.since) ? span(link.since) : '' })}
        </Tag>
        <Advice fabric={fabric} line="link" now={now} onAdviceAction={onAdviceAction} />
      </span>
      <span className="matterBridge-rowLine">
        {Number.isFinite(fabric.heard_at)
          ? t('matter-bridge.labels.active-ago', { ago: ago(fabric.heard_at) })
          : t('matter-bridge.labels.active-unknown')}
      </span>
    </div>
  );
};

export const FabricParts = ({ fabric, now, onAdviceAction }: FabricLinesProps) => {
  const { t } = useTranslation();
  const { parts } = fabric.overview;
  // A bridge older than the page sends this line in a shape of its own: nothing to warn of then.
  if (parts?.status !== 'error' || !Number.isFinite(parts.missing)) {
    return null;
  }
  return (
    <span className="matterBridge-lineRow">
      <StatusLine status={parts.status}>
        {t('matter-bridge.labels.parts-missing', { count: parts.missing, of: parts.of })}
      </StatusLine>
      <Advice fabric={fabric} line="parts" now={now} onAdviceAction={onAdviceAction} />
    </span>
  );
};
