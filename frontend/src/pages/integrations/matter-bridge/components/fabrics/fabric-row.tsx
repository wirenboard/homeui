import { Tag } from '@wirenboard/ui-kit';
import { useTranslation } from 'react-i18next';
import type { MatterBridgeOutcome } from '@/stores/matter-bridge';
import { useTimes } from '../../hooks';
import { bridgeWord, fabricDisplayLabel, fabricVendor } from '../../utils';
import { StatusLine } from '../common';
import { FabricAdvice } from './fabric-advice';
import type {
  FabricLineAdviceProps, FabricLinesProps, FabricPartsProps, FabricProps,
} from './types';

const TAG_OF: Record<MatterBridgeOutcome, 'success' | 'warn' | 'gray'> = { ok: 'success', error: 'warn', off: 'gray' };

export const FabricName = ({ fabric }: FabricProps) => {
  const { t } = useTranslation();
  return (
    <>
      <span className="matterBridge-rowName">{fabricDisplayLabel(fabric, t)}</span>
      <span className="matterBridge-rowLine">{fabricVendor(fabric, t)}</span>
    </>
  );
};

const Advice = ({ fabric, line, onAdviceAction }: FabricLineAdviceProps) => {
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
          {bridgeWord(`matter-bridge.labels.status-${link.kind}`, link.kind, t, {
            ago: link.kind === 'quiet' ? span(link.since) : '',
          })}
        </Tag>
        <Advice fabric={fabric} line="link" onAdviceAction={onAdviceAction} />
      </span>
      <span className="matterBridge-rowLine">
        {Number.isFinite(fabric.last_heard_at)
          ? t('matter-bridge.labels.active-ago', { ago: ago(fabric.last_heard_at) })
          : t('matter-bridge.labels.active-unknown')}
      </span>
    </div>
  );
};

export const FabricParts = ({ fabric, onAdviceAction }: FabricPartsProps) => {
  const { t } = useTranslation();
  const { parts } = fabric.overview;
  if (!parts) {
    return null;
  }
  return (
    <span className="matterBridge-lineRow">
      <StatusLine status={parts.status}>
        {t('matter-bridge.labels.parts-missing', { count: parts.not_subscribed_count, of: parts.total })}
      </StatusLine>
      <Advice fabric={fabric} line="parts" onAdviceAction={onAdviceAction} />
    </span>
  );
};
