import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/alert';
import { Button } from '@/components/button';
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import type { MatterBridgeCommand } from '@/stores/matter-bridge';
import { useTimes } from '../../hooks';
import {
  bridgeWord, fabricDisplayLabel, inPageLanguage, partNameByKey, readingText, replacedLabelText, matterIdHex,
} from '../../utils';
import {
  Details, type DetailsFactsProps, Facts, Section,
} from '../common';
import { FabricController } from './fabric-controller';
import type { FabricDetailsProps } from './types';
import './styles.css';

export const FabricDetails = ({
  fabric, parts = [], now, isChecking, checkRefusal = null, isBridgeOffline, onCheck,
}: FabricDetailsProps) => {
  const { t, i18n } = useTranslation();
  const { ago, day, second } = useTimes(now);
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);

  const controllers = fabric.controllers ?? [];
  const { link, commands } = fabric;

  const vendor = `${fabric.vendor_name ?? t('matter-bridge.labels.unknown')} (${matterIdHex(fabric.vendor_id)})`;

  const pairedVia = () => {
    if (fabric.paired_via?.by === 'page') {
      return t('matter-bridge.labels.via-page');
    }
    if (fabric.paired_via?.by === 'app') {
      return fabric.paired_via.vendor_name
        ? t('matter-bridge.labels.via-app', { vendor: fabric.paired_via.vendor_name })
        : t('matter-bridge.labels.via-app-unknown', { id: matterIdHex(fabric.paired_via.vendor_id) });
    }
    return t('matter-bridge.labels.via-unknown');
  };

  const certificate = () => (fabric.certificate.valid_until === null
    ? t('matter-bridge.labels.certificate-forever', { from: day(fabric.certificate.valid_from) })
    : t('matter-bridge.labels.certificate-until', {
      from: day(fabric.certificate.valid_from),
      date: day(fabric.certificate.valid_until),
    }));

  // In the units of Matter, as the part shows its values.
  const commandText = ({ action, asked: writes }: MatterBridgeCommand) => (action
    ? bridgeWord(`matter-bridge.labels.asked-${action}`, action, t)
    : writes.map(({ role, value, reading }) => `${roleLabel(role)}: ${reading ? readingText(reading, t) : value}`)
      .join(', '));

  const commandRows = (): DetailsFactsProps['rows'] => commands.recent.map((command) => [
    second(command.at),
    <span className="matterBridge-detailsCommand" key={command.at}>
      <span>
        {t('matter-bridge.labels.command', {
          part: partNameByKey(parts, command.part, command.name, t),
          asked: commandText(command),
        })}
      </span>
      <span className="matterBridge-detailsNote">
        {command.from.name ?? command.from.address
          ? t('matter-bridge.labels.command-from', { controller: command.from.name ?? command.from.address })
          : t('matter-bridge.labels.controller-nameless')}
      </span>
      {/* What went to the controls, for whoever looks into why a device did not do as told. */}
      <span className="matterBridge-detailsNote" hidden>
        {t('matter-bridge.labels.command-written', {
          values: command.asked.map(({ role, value }) => `${role}=${value}`).join(', '),
        })}
      </span>
    </span>,
  ]);

  const reply = (answer?: string) => bridgeWord(`matter-bridge.labels.reply-${answer ?? 'unknown'}`, answer, t);

  return (
    <Details copyTitle={fabricDisplayLabel(fabric, t)}>
      <Section title={t('matter-bridge.labels.section-pairing')}>
        <Facts
          rows={[
            [label('vendor'), vendor],
            ...(replacedLabelText(fabric, t) ? [[label('app-label'), replacedLabelText(fabric, t)] as const] : []),
            [label('paired-via'), pairedVia()],
            ...(fabric.certificate ? [[label('certificate'), certificate()] as const] : []),
          ]}
        />
      </Section>

      {link && (
        <Section title={t('matter-bridge.labels.section-commands')}>
          {commands ? (
            <>
              <Facts rows={commandRows()} />
              <span className="matterBridge-detailsNote">
                {t(commands.count > commands.recent.length
                  ? 'matter-bridge.labels.commands-total-more'
                  : 'matter-bridge.labels.commands-total', { count: commands.count, shown: commands.recent.length })}
              </span>
            </>
          ) : (
            <span className="matterBridge-detailsNote">{t('matter-bridge.labels.commands-none')}</span>
          )}
        </Section>
      )}

      {link && (
        <Section title={t('matter-bridge.labels.section-status')}>
          <Facts
            rows={[[
              label('heard'),
              Number.isFinite(fabric.heard_at) ? ago(fabric.heard_at) : t('matter-bridge.labels.heard-unknown'),
            ]]}
          />
          {fabric.advice.map((one) => (
            <Alert
              className="matterBridge-detailsAdvice"
              key={one.code}
              size="small"
              variant={one.line ? 'warn' : 'info'}
            >
              {inPageLanguage(one.text, i18n.language)}
            </Alert>
          ))}
          <div className="matterBridge-detailsCheck" data-nocopy>
            {!isBridgeOffline && (
              <Button
                variant="secondary"
                size="small"
                label={t('matter-bridge.buttons.check-link')}
                isLoading={isChecking}
                disabled={isChecking}
                onClick={onCheck}
              />
            )}
            <span className="matterBridge-detailsNote">
              {t(isBridgeOffline
                ? 'matter-bridge.labels.check-offline'
                : 'matter-bridge.labels.check-hint')}
            </span>
          </div>
          {checkRefusal && (
            <span className="matterBridge-detailsNote matterBridge-dialogError" data-nocopy>{checkRefusal}</span>
          )}
          {Number.isFinite(link.checked_at) && (
            <Facts
              rows={[
                [label('checked'), ago(link.checked_at)],
                [label('in-network'), reply(link.summary.in_network)],
                [label('answers-bridge'), reply(link.summary.answers_bridge)],
                [label('holds-subscriptions'), reply(link.summary.holds_subscriptions)],
              ]}
            />
          )}
        </Section>
      )}

      {fabric.controllers && (
        <Section
          title={t(controllers.length > 1 ? 'matter-bridge.labels.controllers' : 'matter-bridge.labels.controller')}
        >
          <span className="matterBridge-detailsNote">
            {t(controllers.length === 0
              ? 'matter-bridge.labels.controllers-none'
              : 'matter-bridge.labels.controllers-about')}
          </span>
          {controllers.map((controller, order) => (
            <FabricController
              key={`${controller.address}-${controller.mac}-${order}`}
              controller={controller}
              parts={parts}
              fabricPairedAt={fabric.paired_at}
              now={now}
            />
          ))}
        </Section>
      )}
    </Details>
  );
};
