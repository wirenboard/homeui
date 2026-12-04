import { observer } from 'mobx-react-lite';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/alert';
import { Loader } from '@/components/loader';
import { Switch } from '@/components/switch';
import { configuratorStore } from '@/stores/integrations/device-configurator';
import type { AdapterSwitchesProps } from '../types';
import { adapterLabel, exportReason, isAdapterOn } from '../utils';

export const AdapterSwitches = observer(({ target }: AdapterSwitchesProps) => {
  const { t, i18n } = useTranslation();
  const labelId = useId();

  const shown = configuratorStore.adapters
    .map((adapter) => {
      const read = configuratorStore.exports.of(adapter.id);
      return {
        ...adapter,
        label: adapterLabel(adapter, i18n.language),
        read,
        isOn: isAdapterOn(target, adapter),
        // Adapter has a switch but its choice is unknown.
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
      <Link to={`/${url}`}>{t('configurator.labels.adapter-page')}</Link>
    </>
  );

  return (
    <section className="configurator-section">
      <h3 className="configurator-sectionTitle">{t('configurator.labels.show-in-apps')}</h3>
      <div className="configurator-switches">
        {shown.map(({ id, label, read, isOn, isUnknown }) => (
          <span key={id} className="configurator-switch">
            {!read && <Loader size="small" className="configurator-switchLoader" />}
            {read?.state === 'ok' && (
              <Switch
                value={isOn}
                ariaLabelledby={`${labelId}-${id}`}
                onChange={(value) => configuratorStore.setAdapters(target, { [id]: value })}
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
              <span className="sr-only">{exportReason(read)}</span>
            )}
          </span>
        ))}
      </div>
      {shown.filter(({ read }) => read?.state === 'no_api').map(({ id, label, url }) => (
        <p key={id} className="configurator-adapterNote">
          {t('configurator.labels.adapter-problem', { title: label, reason: t('configurator.labels.exports-no-api') })}
          {pageLink(url)}
        </p>
      ))}
      {shown.filter(({ isUnknown }) => isUnknown).map(({ id, label, url, read }) => (
        <Alert key={id} id={noteId(id)} variant="warn" size="small" className="configurator-alertInline">
          {t('configurator.labels.adapter-problem', { title: label, reason: exportReason(read) })}
          {!read.isConverterSilent && read.state !== 'unsupported' && pageLink(url)}
        </Alert>
      ))}
      {shown.every(({ read, isOn }) => read?.state === 'ok' && !isOn) && (
        <Alert variant="warn" size="small" className="configurator-alertInline">
          {t('configurator.labels.no-apps')}
        </Alert>
      )}
    </section>
  );
});
