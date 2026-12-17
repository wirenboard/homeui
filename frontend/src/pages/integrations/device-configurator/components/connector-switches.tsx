import { observer } from 'mobx-react-lite';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/alert';
import { Loader } from '@/components/loader';
import { Switch } from '@/components/switch';
import { configuratorStore } from '@/stores/device-configurator';
import type { ConnectorSwitchesProps } from '../types';
import { connectorLabel, exposureReason, isSwitchedOnFor } from '../utils';

export const ConnectorSwitches = observer(({ target }: ConnectorSwitchesProps) => {
  const { t, i18n } = useTranslation();
  const labelId = useId();

  const shown = configuratorStore.connectors
    .map((connector) => {
      const read = configuratorStore.exposure.of(connector.id);
      return {
        ...connector,
        label: connectorLabel(connector, i18n.language),
        read,
        isOn: isSwitchedOnFor(target, connector),
        isUnknown: !!read && read.state !== 'ok' && read.state !== 'no_api',
      };
    });

  if (!shown.length) {
    return null;
  }

  const noteId = (id: string) => `${labelId}-${id}-note`;
  const pageLink = (url?: string) => url && (
    <>
      {' '}
      <Link to={`/${url}`}>{t('configurator.labels.connector-page')}</Link>
    </>
  );

  return (
    <section className="configurator-section">
      <h3 className="configurator-sectionTitle">{t('configurator.labels.expose-to-apps')}</h3>
      <div className="configurator-switches">
        {shown.map(({ id, label, read, isOn, isUnknown }) => (
          <span key={id} className="configurator-switch">
            {!read && <Loader size="small" className="configurator-switchLoader" />}
            {read?.state === 'ok' && (
              <Switch
                value={isOn}
                ariaLabelledby={`${labelId}-${id}`}
                onChange={(value) => configuratorStore.switchExposure(target, { [id]: value })}
              />
            )}
            {read?.state === 'no_api' && <span className="configurator-switchNone" aria-hidden="true">—</span>}
            {isUnknown && (
              <Switch
                value={false}
                ariaLabelledby={`${labelId}-${id}`}
                ariaDescribedby={noteId(id)}
                isDisabled
                isInvalid
                onChange={() => undefined}
              />
            )}
            <span id={`${labelId}-${id}`}>{label}</span>
            {read?.state === 'no_api' && (
              <span className="sr-only">{exposureReason(read)}</span>
            )}
          </span>
        ))}
      </div>
      {shown.filter(({ read }) => read?.state === 'no_api').map(({ id, label, url }) => (
        <p key={id} className="configurator-connectorNote">
          {t('configurator.labels.connector-problem', {
            title: label, reason: t('configurator.labels.exposure-no-api'),
          })}
          {pageLink(url)}
        </p>
      ))}
      {shown.filter(({ isUnknown }) => isUnknown).map(({ id, label, url, read }) => (
        <Alert key={id} id={noteId(id)} variant="warn" size="small" className="configurator-alertInline">
          {t('configurator.labels.connector-problem', { title: label, reason: exposureReason(read) })}
          {!read.isBackendSilent && read.state !== 'unsupported' && pageLink(url)}
        </Alert>
      ))}
      {shown.every(({ read, isOn }) => read?.state === 'ok' && !isOn) && (
        <Alert variant="warn" size="small" className="configurator-alertInline">
          {t('configurator.labels.exposed-to-none')}
        </Alert>
      )}
    </section>
  );
});
