import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import { deviceTypeText } from '../../utils';
import type { PartFormsProps } from './types';

/**
 * The forms a part can take, chosen at once on a click; the warning stands before them. "Automatically"
 * follows the channels of the part, a form named stays as it is: the two differ once a channel is added.
 * A list of buttons and not radios: a radio is chosen by an arrow, and here a choice rebuilds the device.
 */
export const PartForms = ({ matter, isBusy, onChoose }: PartFormsProps) => {
  const { t } = useTranslation();
  const forms = matter.forms ?? [];
  const auto = forms.find((form) => form.auto);
  const { chosen } = matter;
  // A form chosen and not taken is no option to mark: the row above the list says why.
  const isPicked = (variant: string | null) => (variant === null
    ? !chosen
    : Boolean(chosen?.fits) && chosen.variant === variant);
  const rolesOf = (roles: string[]) => roles
    .map((role) => t(`configurator.roles.${role}`, { defaultValue: role }))
    .join(', ');

  // aria-disabled and not disabled: the button pressed keeps the focus while the bridge works.
  const option = (variant: string | null, text: string, note: string) => (
    <li key={variant ?? ''}>
      <button
        type="button"
        className={classNames('matterBridge-formOption', { 'matterBridge-formOptionPicked': isPicked(variant) })}
        aria-current={isPicked(variant) || undefined}
        aria-disabled={isBusy || undefined}
        onClick={() => {
          if (!isBusy && !isPicked(variant)) {
            onChoose(variant);
          }
        }}
      >
        <span className="matterBridge-formOptionText">
          <span>{text}</span>
          <span className="matterBridge-detailsNote">{note}</span>
        </span>
        {isPicked(variant) && <CheckIcon className="matterBridge-formOptionCheck" aria-hidden="true" />}
      </button>
    </li>
  );

  return (
    <div className="matterBridge-forms" data-nocopy>
      <span className="matterBridge-detailsNote">{t('matter-bridge.labels.form-warning')}</span>
      <span className="matterBridge-detailsNote" role="status">
        {isBusy ? t('matter-bridge.labels.form-busy') : ''}
      </span>
      <ul className="matterBridge-formList" aria-label={t('matter-bridge.labels.fact-matter-type')}>
        {(auto || chosen) && option(
          null,
          auto
            ? t('matter-bridge.labels.form-auto', { type: deviceTypeText(auto.device_type) })
            : t('matter-bridge.labels.form-auto-plain'),
          t('matter-bridge.labels.form-auto-note'),
        )}
        {/* One form is nothing to pin: there is only a kept choice to give back. */}
        {forms.length > 1 && forms.map((form) => option(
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
