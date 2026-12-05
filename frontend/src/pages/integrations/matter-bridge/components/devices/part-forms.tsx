import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { deviceTypeText } from '../../utils';
import type { PartFormsProps } from './types';

/**
 * The forms a part can take, chosen at once on a click; the warning stands before them. "Automatically"
 * follows the channels of the part, a form named stays as it is: the two differ once a channel is added.
 */
export const PartForms = ({ matter, isBusy, onChoose }: PartFormsProps) => {
  const { t } = useTranslation();
  const auto = matter.forms.find((form) => form.auto);
  const { chosen } = matter;
  // A form chosen and not taken is no option to mark: the row above the list says why.
  const isPicked = (variant: string | null) => (variant === null
    ? !chosen
    : Boolean(chosen?.fits) && chosen.variant === variant);
  const rolesOf = (roles: string[]) => roles
    .map((role) => t(`configurator.roles.${role}`, { defaultValue: role }))
    .join(', ');

  const option = (variant: string | null, text: string, note: string) => (
    <li key={variant ?? ''}>
      <button
        type="button"
        role="radio"
        className={classNames('matterBridge-formOption', { 'matterBridge-formOptionPicked': isPicked(variant) })}
        aria-checked={isPicked(variant)}
        disabled={isBusy}
        onClick={() => {
          if (!isPicked(variant)) {
            onChoose(variant);
          }
        }}
      >
        <span>{text}</span>
        <span className="matterBridge-detailsNote">{note}</span>
      </button>
    </li>
  );

  return (
    <div className="matterBridge-forms" data-nocopy>
      <span className="matterBridge-detailsNote">{t('matter-bridge.labels.form-warning')}</span>
      <ul className="matterBridge-formList" role="radiogroup" aria-label={t('matter-bridge.labels.fact-matter-type')}>
        {auto && option(
          null,
          t('matter-bridge.labels.form-auto', { type: deviceTypeText(auto.device_type) }),
          t('matter-bridge.labels.form-auto-note'),
        )}
        {matter.forms.map((form) => option(
          form.variant,
          deviceTypeText(form.device_type),
          form.uncarried.length > 0
            ? t('matter-bridge.labels.form-uncarried', { roles: rolesOf(form.uncarried) })
            : t('matter-bridge.labels.form-kept'),
        ))}
      </ul>
    </div>
  );
};
