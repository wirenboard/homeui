import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import type { MatterBridgeChosenForm } from '@/stores/matter-bridge';
import {
  appLabel, deviceTypeText, partName, partReason, reasonText, STATUS_OF_ANSWER,
} from '../../utils';
import {
  Details, type DetailsFactsProps, Facts, Section,
} from '../common';
import { ChannelReading } from './device-row';
import { PartForms } from './part-forms';
import type { PartDetailsProps } from './types';

export const PartDetails = ({
  part, fabrics, onOpenInConfigurator, isChoosingForm = false, hasFormFailed = false, onChooseForm,
}: PartDetailsProps) => {
  const { t } = useTranslation();
  // Kept while the part is built anew in the form chosen: the list stays open through it.
  const [isPicking, setPicking] = useState(false);
  const formsId = useId();
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);
  const unknown = t('matter-bridge.labels.unknown');
  const { matter, followed_by: followed, device: { zone } } = part;
  // A choice kept by the bridge can always be given back, whatever there is to choose from now.
  const canChoose = Boolean(onChooseForm) && ((matter?.forms?.length ?? 0) > 1 || Boolean(matter?.chosen));
  // Closed with its button gone: it does not open again by itself when the button comes back.
  useEffect(() => {
    if (!canChoose) {
      setPicking(false);
    }
  }, [canChoose]);
  const chosenUnfit = matter?.chosen && !matter.chosen.fits ? matter.chosen : null;
  const failure = (
    <span className="matterBridge-detailsNote matterBridge-dialogError" role="status" data-nocopy>
      {t('matter-bridge.labels.form-failed')}
    </span>
  );
  // Quiet: the bridge kept the choice and gives the part as it would itself, nothing is broken.
  const chosenRow = ({ device_type: type, code }: MatterBridgeChosenForm): DetailsFactsProps['rows'][number] => [
    label('matter-chosen'),
    <span className="matterBridge-lineQuiet" key="chosen">
      {[type && deviceTypeText(type), reasonText(code, t)].filter(Boolean).join(', ')}
    </span>,
  ];

  const appRows: DetailsFactsProps['rows'] = (followed?.answers ?? []).map(({ index, answer }) => [
    appLabel(fabrics, index, t),
    t(`matter-bridge.labels.app-says-${answer}`),
    STATUS_OF_ANSWER[answer],
  ]);

  const channelRows: DetailsFactsProps['rows'] = part.channels.map((channel) => [
    t(`configurator.roles.${channel.role}`, { defaultValue: channel.role }),
    <span className="matterBridge-detailsCommand" key={channel.role}>
      {channel.status === 'ok' ? <ChannelReading channel={channel} /> : <span>{reasonText(channel.code, t)}</span>}
      {channel.control && <span className="matterBridge-detailsNote">{channel.control}</span>}
    </span>,
    channel.status,
  ]);

  return (
    <Details
      title={partName(part, t)}
      footer={(
        <Button
          size="small"
          variant="secondary"
          label={t('matter-bridge.buttons.open-configurator')}
          onClick={onOpenInConfigurator}
        />
      )}
    >
      <div className="matterBridge-detailsSection">
        <Facts rows={[[label('short-id'), part.short_id]]} />
      </div>

      {!part.exposed && (
        <Section title={t('matter-bridge.labels.section-not-passed')}>
          <Facts rows={[[label('reason'), partReason(part, t) || unknown]]} />
          {/* A form kept for a part not given - its build failed, say - can be given back here alone. */}
          {part.chosen_variant && onChooseForm && (
            <div className="matterBridge-detailsCheck" data-nocopy>
              <Button
                size="small"
                variant="secondary"
                label={t('matter-bridge.buttons.form-give-back')}
                isLoading={isChoosingForm}
                disabled={isChoosingForm}
                onClick={() => onChooseForm(null)}
              />
              <span className="matterBridge-detailsNote">
                {t('matter-bridge.labels.form-kept-not-given')}
              </span>
            </div>
          )}
          {hasFormFailed && !matter && failure}
        </Section>
      )}

      {appRows.length > 0 && (
        <Section title={t('matter-bridge.labels.section-apps')}>
          <Facts rows={appRows} />
          {followed.answer === 'no' && (
            <div className="matterBridge-detailsAdvice">
              <span>{t('matter-bridge.labels.app-no-advice')}</span>
              <ul>
                <li>{t('matter-bridge.labels.app-no-added-later')}</li>
                <li>{t('matter-bridge.labels.app-no-type')}</li>
              </ul>
            </div>
          )}
        </Section>
      )}

      {channelRows.length > 0 && (
        <Section title={t('matter-bridge.labels.section-channels')}>
          <Facts rows={channelRows} />
        </Section>
      )}

      {matter && (
        <Section title={t('matter-bridge.labels.section-given')}>
          <Facts
            rows={[
              [
                label('matter-type'),
                <span className="matterBridge-formType" key="type">
                  {/* A bridge from before the form was told says no type. */}
                  <span>{matter.form ? deviceTypeText(matter.form.device_type) : unknown}</span>
                  {canChoose && (
                    <span data-nocopy>
                      <Button
                        className="matterBridge-formToggle"
                        size="small"
                        variant="secondary"
                        label={t(isPicking ? 'matter-bridge.buttons.form-close' : 'matter-bridge.buttons.form-change')}
                        aria-expanded={isPicking}
                        aria-controls={formsId}
                        onClick={() => setPicking(!isPicking)}
                      />
                    </span>
                  )}
                </span>,
              ],
              ...(chosenUnfit ? [chosenRow(chosenUnfit)] : []),
              [label('matter-model'), matter.model ?? unknown],
              [label('matter-name'), part.name],
              [
                label('matter-zone'),
                zone ? t('matter-bridge.labels.zone-as-room', { zone: zone.name }) : t('matter-bridge.labels.none'),
              ],
              [label('power'), t(`matter-bridge.labels.power-${matter.power ?? 'none'}`)],
              [label('endpoint'), matter.endpoint ?? unknown],
            ]}
          />
          {canChoose && isPicking && (
            <div id={formsId}>
              <PartForms matter={matter} isBusy={isChoosingForm} onChoose={onChooseForm} />
            </div>
          )}
          {hasFormFailed && failure}
        </Section>
      )}
    </Details>
  );
};
