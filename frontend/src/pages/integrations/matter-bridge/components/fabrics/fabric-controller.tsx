import { useTranslation } from 'react-i18next';
import { useTimes } from '../../hooks';
import { bridgeWord, partNameByKey, roleSaysKey } from '../../utils';
import { Facts } from '../common';
import type { FabricControllerProps } from './types';
import './styles.css';

// More names than this in one cell push everything below them off the screen.
const MISSING_SHOWN = 3;

export const FabricController = ({
  controller, parts = [], fabricPairedAt, now,
}: FabricControllerProps) => {
  const { t } = useTranslation();
  const { ago, minute } = useTimes(now);
  const label = (name: string) => t(`matter-bridge.labels.fact-${name}`);
  const unknown = t('matter-bridge.labels.unknown');
  const none = t('matter-bridge.labels.none');
  const { matter, watching } = controller;
  const explicit = watching?.way === 'explicit' ? watching : null;
  const missesSome = explicit?.missing.length > 0;

  const title = () => {
    const { role, role_name: roleName } = controller;
    const isDated = Number.isFinite(fabricPairedAt);
    return (
      <>
        <span className="matterBridge-detailsRole">
          {bridgeWord(`matter-bridge.labels.role-${roleName.replace(/_/g, '-')}`, roleName, t)}
        </span>
        {` — ${bridgeWord(
          `matter-bridge.labels.${roleSaysKey(role, isDated)}`,
          role,
          t,
          isDated ? { date: minute(fabricPairedAt) } : {},
        )}`}
      </>
    );
  };

  const follows = () => {
    if (explicit) {
      return missesSome
        ? t('matter-bridge.labels.watching-some', { count: explicit.followed.length, of: explicit.of })
        : t('matter-bridge.labels.watching-all', { of: explicit.of });
    }
    return watching?.way === 'wildcard'
      ? <span className="matterBridge-lineQuiet">{t('matter-bridge.labels.watching-wildcard')}</span>
      : t('matter-bridge.labels.watching-none');
  };

  const missing = () => {
    const names = explicit.missing.map((key, place) => partNameByKey(parts, key, explicit.missing_names?.[place], t));
    const shown = names.slice(0, MISSING_SHOWN).join(', ');
    return (
      <span className="matterBridge-detailsMissing">
        {names.length > MISSING_SHOWN
          ? t('matter-bridge.labels.missing-more', { names: shown, count: names.length - MISSING_SHOWN })
          : shown}
      </span>
    );
  };

  const revision = (number?: number | null) => (Number.isFinite(number) ? number : unknown);

  // The revisions are for whoever compares the app with the specification: a remark under the version.
  const version = () => {
    const said = matter ? matter.version ?? t('matter-bridge.labels.specification-old') : unknown;
    if (!Number.isFinite(matter?.data_model_revision) && !Number.isFinite(matter?.interaction_model_revision)) {
      return said;
    }
    return (
      <span className="matterBridge-detailsCommand">
        <span>{said}</span>
        <span className="matterBridge-detailsNote">
          {t('matter-bridge.labels.matter-revisions', {
            data: revision(matter.data_model_revision),
            interaction: revision(matter.interaction_model_revision),
          })}
        </span>
      </span>
    );
  };

  return (
    <div className="matterBridge-detailsController">
      <h5 className="matterBridge-detailsControllerTitle">{title()}</h5>
      {/* What changes and can go wrong first; what the controller is, which does not change, apart below. */}
      <Facts
        rows={[
          [label('subscriptions'), controller.subscriptions > 0 ? controller.subscriptions : none],
          [label('watching'), follows(), missesSome ? 'error' : undefined],
          ...(missesSome
            ? [[label('not-watching'), missing(), 'error'] as const]
            : []),
          [label('heard'), Number.isFinite(controller.heard_at) ? ago(controller.heard_at) : unknown],
        ]}
      />
      <h6 className="matterBridge-detailsControllerSubtitle">{t('matter-bridge.labels.controller-about')}</h6>
      <Facts
        rows={[
          [label('controller-name'), controller.name ?? t('matter-bridge.labels.controller-nameless')],
          [label('controller-mac'), controller.mac ?? unknown],
          [label('controller-address'), controller.address ?? unknown],
          [label('matter'), version()],
        ]}
      />
    </div>
  );
};
