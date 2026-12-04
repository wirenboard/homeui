import { useTranslation } from 'react-i18next';
import { useTimes } from '../hooks';
import type { FabricControllerProps } from '../types';
import { partNameByKey, roleSaysKey } from '../utils';
import { Facts } from './details';

// More names than this in one cell push everything below them off the screen.
const MISSING_SHOWN = 3;

/**
 * The same rows as every other controller has, in the same order, so two of them are compared by
 * reading down. What is not known is said in a word, not left out.
 */
export const FabricController = ({
  controller, parts = [], pairedAt, now,
}: FabricControllerProps) => {
  const { t } = useTranslation();
  const { ago, minute } = useTimes(now);
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);
  const unknown = t('matter-bridge.labels.unknown');
  const none = t('matter-bridge.labels.none');
  const { matter, watching } = controller;
  const followsOnlySome = watching?.kind === 'some';

  const title = () => {
    const { role, role_name: roleName } = controller;
    const isDated = Number.isFinite(pairedAt);
    return (
      <>
        <span className="matterBridge-detailsRole">
          {t(`matter-bridge.labels.role-${roleName.replace(/_/g, '-')}`)}
        </span>
        {` - ${t(`matter-bridge.labels.${roleSaysKey(role, isDated)}`, isDated ? { date: minute(pairedAt) } : {})}`}
      </>
    );
  };

  // A controller with no session follows nothing.
  const follows = {
    all: t('matter-bridge.labels.watching-all', { count: watching?.of }),
    some: t('matter-bridge.labels.watching-some', { count: watching?.followed.length, of: watching?.of }),
    none,
  }[watching ? watching.kind : 'none'];

  const missing = () => {
    const names = watching.missing.map((key, place) => partNameByKey(parts, key, watching.missing_names?.[place], t));
    const shown = names.slice(0, MISSING_SHOWN).join(', ');
    return (
      <span className="matterBridge-detailsMissing">
        {names.length > MISSING_SHOWN
          ? t('matter-bridge.labels.missing-more', { names: shown, count: names.length - MISSING_SHOWN })
          : shown}
      </span>
    );
  };

  const revision = (number?: number | null) => (Number.isFinite(number)
    ? t('matter-bridge.labels.revision', { revision: number })
    : unknown);

  return (
    <div className="matterBridge-detailsController">
      <h5 className="matterBridge-detailsControllerTitle">{title()}</h5>
      <Facts
        rows={[
          [label('controller-name'), controller.name ?? t('matter-bridge.labels.controller-nameless')],
          [label('controller-mac'), controller.mac ?? unknown],
          [label('controller-address'), controller.address ?? unknown],
          [label('subscriptions'), controller.subscriptions > 0 ? controller.subscriptions : none],
          [label('watching'), follows, followsOnlySome ? 'error' : undefined],
          ...(followsOnlySome
            ? [[label('not-watching'), missing(), 'error'] as const]
            : []),
          [label('heard'), Number.isFinite(controller.heard_at) ? ago(controller.heard_at) : unknown],
          [label('matter'), matter ? matter.version ?? t('matter-bridge.labels.specification-old') : unknown],
          [label('data-model'), revision(matter?.data_model_revision)],
          [label('interaction-model'), revision(matter?.interaction_model_revision)],
        ]}
      />
    </div>
  );
};
