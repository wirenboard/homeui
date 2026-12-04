import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { MAX_MOBILE_WIDTH } from '@/common/breakpoints';
import { Card } from '@/components/card';
import { Table, TableCell, TableRow } from '@/components/table';
import type { MatterFabric } from '@/stores/matter-bridge';
import { useOpened, useTimes } from '../hooks';
import type { FabricsCardProps } from '../types';
import { fabricDisplayLabel } from '../utils';
import { DetailsToggle } from './details';
import { FabricDetails } from './fabric-details';
import { FabricMenu } from './fabric-menu';
import { FabricLines, FabricName } from './fabric-row';

/**
 * The date keeps a column of its own: it is the one fact here that is compared between rows. What
 * is put inside the card goes under the list: the way to add a fabric is its last line.
 */
export const FabricsCard = ({
  fabrics, parts = [], fabricsSince, onAction, onAdvice, now = Date.now(), checkingIndex = null,
  failedCheckIndex = null, isOffline, onCheck, children,
}: FabricsCardProps) => {
  const { t } = useTranslation();
  const isMobile = useMediaQuery({ maxWidth: MAX_MOBILE_WIDTH });
  const [isOpened, toggle] = useOpened<number>();
  const { minute, longDay } = useTimes(now);

  // The bound of an unknown pairing carries no minutes: nothing happened to the fabric at that moment.
  const pairedText = (fabric: MatterFabric) => {
    switch (fabric.paired_kind) {
      case 'dated':
        return minute(fabric.paired_at);
      case 'before':
        return t('matter-bridge.labels.paired-before', { date: longDay(fabricsSince) });
      default:
        return t('matter-bridge.labels.unknown');
    }
  };

  const linesOf = (fabric: MatterFabric) => (
    <FabricLines fabric={fabric} now={now} onAdvice={onAdvice && ((advice) => onAdvice(fabric, advice))} />
  );

  const buttonsOf = (fabric: MatterFabric) => (
    <>
      <DetailsToggle
        isOpened={isOpened(fabric.index)}
        label={t('matter-bridge.buttons.fabric-details', { label: fabricDisplayLabel(fabric, t) })}
        onToggle={() => toggle(fabric.index)}
      />
      <FabricMenu label={fabricDisplayLabel(fabric, t)} onChoose={(action) => onAction(fabric, action)} />
    </>
  );

  const detailsOf = (fabric: MatterFabric) => (
    <FabricDetails
      fabric={fabric}
      parts={parts}
      now={now}
      isChecking={checkingIndex === fabric.index}
      hasCheckFailed={failedCheckIndex === fabric.index}
      isOffline={isOffline}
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
            <div className="matterBridge-rowBlock">{linesOf(fabric)}</div>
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
            <TableCell className="matterBridge-linesCell">{t('matter-bridge.labels.column-status')}</TableCell>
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
              <TableCell className="matterBridge-linesCell" verticalAlign="top">{linesOf(fabric)}</TableCell>
              <TableCell verticalAlign="top">
                <span className="matterBridge-rowButtons">{buttonsOf(fabric)}</span>
              </TableCell>
            </TableRow>,
            isOpened(fabric.index) && (
              <TableRow key={`${fabric.index}-details`} className="matterBridge-detailsRow">
                <TableCell colSpan={4}>{detailsOf(fabric)}</TableCell>
              </TableRow>
            ),
          ])}
        </Table>
      )}
      {children}
    </Card>
  );
};
