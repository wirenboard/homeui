import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { deviceTypeText } from '../../utils';
import type { PartFormsProps } from './types';

/** The forms a part can take, chosen at once on a click; the warning stands before them, not after. */
export const PartForms = ({
  matter, isBusy, hasFailed, onChoose,
}: PartFormsProps) => {
  const { t } = useTranslation();
  const auto = matter.forms.find((form) => form.auto);
  // The one the bridge takes chosen by name is the same as none chosen.
  const picked = matter.chosen?.fits && matter.chosen.variant !== auto?.variant ? matter.chosen.variant : null;
  const rolesOf = (roles: string[]) => roles
    .map((role) => t(`configurator.roles.${role}`, { defaultValue: role }))
    .join(', ');

  const option = (variant: string | null, text: string, note?: string) => (
    <li key={variant ?? ''}>
      <button
        type="button"
        className={classNames('matterBridge-formOption', { 'matterBridge-formOptionPicked': picked === variant })}
        aria-pressed={picked === variant}
        disabled={isBusy}
        onClick={() => {
          if (picked !== variant) {
            onChoose(variant);
          }
        }}
      >
        <span>{text}</span>
        {note && <span className="matterBridge-detailsNote">{note}</span>}
      </button>
    </li>
  );

  return (
    <div className="matterBridge-forms" data-nocopy>
      <span className="matterBridge-detailsNote">{t('matter-bridge.labels.form-warning')}</span>
      <ul className="matterBridge-formList">
        {auto && option(null, t('matter-bridge.labels.form-auto', { type: deviceTypeText(auto.device_type) }))}
        {matter.forms.filter((form) => !form.auto).map((form) => option(
          form.variant,
          deviceTypeText(form.device_type),
          form.uncarried.length > 0
            ? t('matter-bridge.labels.form-uncarried', { roles: rolesOf(form.uncarried) })
            : undefined,
        ))}
      </ul>
      {hasFailed && (
        <span className="matterBridge-detailsNote matterBridge-dialogError">
          {t('matter-bridge.labels.form-failed')}
        </span>
      )}
    </div>
  );
};
