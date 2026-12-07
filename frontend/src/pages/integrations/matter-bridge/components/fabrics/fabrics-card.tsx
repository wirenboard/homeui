import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Card } from '@/components/card';
import { Table, TableCell, TableRow } from '@/components/table';
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { useOpened, useTimes } from '../../hooks';
import { fabricDisplayLabel } from '../../utils';
import { DetailsToggle } from '../common';
import { AdviceDialog } from './advice-dialog';
import { FabricDetails } from './fabric-details';
import { FabricLabelDialog } from './fabric-label-dialog';
import { FabricMenu } from './fabric-menu';
import { FabricName, FabricParts, FabricStatus } from './fabric-row';
import { type AdviceToConfirm, type FabricsCardProps, FabricMenuAction } from './types';
import { UnpairDialog } from './unpair-dialog';
import '../common/styles.css';
import './styles.css';

export const FabricsCard = ({
  fabrics, parts = [], fabricsSince, now, checkingIndex = null,
  failedCheckIndex = null, isBridgeOffline, onCheck, children,
}: FabricsCardProps) => {
  const { t } = useTranslation();
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [isOpened, toggle] = useOpened<number>();
  const { minute, longDay } = useTimes(now);
  const [fabricToUnpair, setFabricToUnpair] = useState<MatterBridgeFabric | null>(null);
  const [fabricToLabel, setFabricToLabel] = useState<MatterBridgeFabric | null>(null);
  const [adviceToConfirm, setAdviceToConfirm] = useState<AdviceToConfirm | null>(null);

  const chooseFabricAction = (fabric: MatterBridgeFabric, action: FabricMenuAction) => {
    switch (action) {
      case FabricMenuAction.Unpair:
        setFabricToUnpair(fabric);
        break;
      case FabricMenuAction.SetLocalFabricLabel:
        setFabricToLabel(fabric);
        break;
    }
  };

  // The bound of an unknown pairing carries no minutes: nothing happened to the fabric at that moment.
  const pairedText = (fabric: MatterBridgeFabric) => {
    switch (fabric.paired_kind) {
      case 'dated':
        return minute(fabric.paired_at);
      case 'before':
        return t('matter-bridge.labels.paired-before', { date: longDay(fabricsSince) });
      default:
        return t('matter-bridge.labels.unknown');
    }
  };

  const statusOf = (fabric: MatterBridgeFabric) => (
    <FabricStatus fabric={fabric} now={now} onAdviceAction={(advice) => setAdviceToConfirm({ fabric, advice })} />
  );

  const partsOf = (fabric: MatterBridgeFabric) => (
    <FabricParts fabric={fabric} now={now} onAdviceAction={(advice) => setAdviceToConfirm({ fabric, advice })} />
  );

  const buttonsOf = (fabric: MatterBridgeFabric) => (
    <>
      <DetailsToggle
        isOpened={isOpened(fabric.index)}
        label={t('matter-bridge.buttons.fabric-details', { label: fabricDisplayLabel(fabric, t) })}
        onToggle={() => toggle(fabric.index)}
      />
      <FabricMenu label={fabricDisplayLabel(fabric, t)} onChoose={(action) => chooseFabricAction(fabric, action)} />
    </>
  );

  const detailsOf = (fabric: MatterBridgeFabric) => (
    <FabricDetails
      fabric={fabric}
      parts={parts}
      now={now}
      isChecking={checkingIndex === fabric.index}
      hasCheckFailed={failedCheckIndex === fabric.index}
      isBridgeOffline={isBridgeOffline}
      onCheck={() => onCheck(fabric)}
    />
  );

  const fabricRows = (
    <ul className="matterBridge-rows">
      {fabrics.map((fabric) => (
        <li className="matterBridge-row" key={fabric.index}>
          <div className="matterBridge-rowMain">
            <FabricName fabric={fabric} />
            <span className="matterBridge-rowLine">
              {`${t('matter-bridge.labels.column-paired')}: ${pairedText(fabric)}`}
            </span>
            <div className="matterBridge-rowBlock">{statusOf(fabric)}</div>
            <span className="matterBridge-rowLine">
              {t('matter-bridge.labels.column-parts')}
              {': '}
              {partsOf(fabric)}
            </span>
          </div>
          <div className="matterBridge-rowAction">{buttonsOf(fabric)}</div>
          {isOpened(fabric.index) && detailsOf(fabric)}
        </li>
      ))}
    </ul>
  );

  return (
    <Card className="matterBridge-card matterBridge-fabrics" heading={t('matter-bridge.labels.fabrics')}>
      {fabrics.length > 0 && isMobile && fabricRows}
      {fabrics.length > 0 && !isMobile && (
        <Table isFullWidth>
          <TableRow isHeading>
            <TableCell width="26%">{t('matter-bridge.labels.column-fabric')}</TableCell>
            <TableCell>{t('matter-bridge.labels.column-paired')}</TableCell>
            <TableCell>{t('matter-bridge.labels.column-status')}</TableCell>
            <TableCell className="matterBridge-linesCell">{t('matter-bridge.labels.column-parts')}</TableCell>
            <TableCell>
              <span className="sr-only">{t('matter-bridge.labels.column-actions')}</span>
            </TableCell>
          </TableRow>

          {fabrics.flatMap((fabric) => [
            <TableRow key={fabric.index}>
              <TableCell verticalAlign="top"><FabricName fabric={fabric} /></TableCell>
              <TableCell verticalAlign="top">
                <span className="matterBridge-fabricWhen">{pairedText(fabric)}</span>
              </TableCell>
              <TableCell verticalAlign="top">{statusOf(fabric)}</TableCell>
              <TableCell className="matterBridge-linesCell" verticalAlign="top">{partsOf(fabric)}</TableCell>
              <TableCell verticalAlign="top">
                <span className="matterBridge-rowButtons">{buttonsOf(fabric)}</span>
              </TableCell>
            </TableRow>,
            isOpened(fabric.index) && (
              <TableRow key={`${fabric.index}-details`} className="matterBridge-detailsRow">
                <TableCell colSpan={5}>{detailsOf(fabric)}</TableCell>
              </TableRow>
            ),
          ])}
        </Table>
      )}
      {children}

      <UnpairDialog fabric={fabricToUnpair} onClose={() => setFabricToUnpair(null)} />
      <AdviceDialog adviceToConfirm={adviceToConfirm} onClose={() => setAdviceToConfirm(null)} />
      <FabricLabelDialog fabric={fabricToLabel} onClose={() => setFabricToLabel(null)} />
    </Card>
  );
};
