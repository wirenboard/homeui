import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import type { MatterCommand } from '@/stores/matter-bridge';
import { useTimes } from '../hooks';
import type { DetailsFactsProps, FabricDetailsProps } from '../types';
import {
  fabricDisplayLabel, partNameByKey, replacedLabelText, said, vendorHex,
} from '../utils';
import { Details, Facts, Section } from './details';
import { FabricController } from './fabric-controller';
import { StatusLine } from './status-line';

/** A problem the row marked is marked here again, with the same sign, at the fact that says it. */
export const FabricDetails = ({
  fabric, parts = [], now, isChecking, hasCheckFailed, isOffline, onCheck,
}: FabricDetailsProps) => {
  const { t, i18n } = useTranslation();
  const { ago, day, second } = useTimes(now);
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);

  const controllers = fabric.controllers ?? [];
  const { link, commands } = fabric;

  const vendor = fabric.vendor_name
    ? `${fabric.vendor_name} (${vendorHex(fabric.vendor_id)})`
    : vendorHex(fabric.vendor_id);

  const pairedVia = () => {
    if (fabric.paired_via?.by === 'page') {
      return t('matter-bridge.labels.via-page');
    }
    if (fabric.paired_via?.by === 'app') {
      return t('matter-bridge.labels.via-app', {
        vendor: fabric.paired_via.vendor_name ?? vendorHex(fabric.paired_via.vendor_id),
      });
    }
    return t('matter-bridge.labels.via-unknown');
  };

  const certificate = () => (fabric.certificate.valid_until === null
    ? t('matter-bridge.labels.certificate-forever', { from: day(fabric.certificate.valid_from) })
    : t('matter-bridge.labels.certificate-until', {
      from: day(fabric.certificate.valid_from),
      date: day(fabric.certificate.valid_until),
    }));

  const asked = ({ action, asked: writes }: MatterCommand) => (action
    ? t(`matter-bridge.labels.asked-${action}`)
    : writes.map(({ role, value }) => `${role}: ${value}`).join(', '));

  const commandRows = (): DetailsFactsProps['rows'] => commands.recent.map((command) => [
    second(command.at),
    <span className="matterBridge-detailsCommand" key={command.at}>
      <span>
        {t('matter-bridge.labels.command', {
          part: partNameByKey(parts, command.part, command.name, t),
          asked: asked(command),
        })}
      </span>
      <span className="matterBridge-detailsNote">
        {command.from.name ?? command.from.address
          ? t('matter-bridge.labels.command-from', { controller: command.from.name ?? command.from.address })
          : t('matter-bridge.labels.controller-nameless')}
      </span>
    </span>,
  ]);

  const reply = (answer?: string) => t(`matter-bridge.labels.reply-${answer ?? 'unknown'}`);

  return (
    <Details title={fabricDisplayLabel(fabric, t)}>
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
            <span className="matterBridge-detailsAdvice" key={one.code}>
              {one.line
                ? <StatusLine status="error">{said(one.text, i18n.language)}</StatusLine>
                : said(one.text, i18n.language)}
            </span>
          ))}
          <div className="matterBridge-detailsCheck" data-nocopy>
            {!isOffline && (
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
              {t(isOffline
                ? 'matter-bridge.labels.check-offline'
                : isChecking ? 'matter-bridge.labels.check-running' : 'matter-bridge.labels.check-hint')}
            </span>
          </div>
          {hasCheckFailed && (
            <span className="matterBridge-detailsNote matterBridge-dialogError">
              {t('matter-bridge.labels.check-failed')}
            </span>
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
              pairedAt={fabric.paired_at}
              now={now}
            />
          ))}
        </Section>
      )}
    </Details>
  );
};
