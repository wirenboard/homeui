import classNames from 'classnames';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import LockIcon from '@/assets/icons/lock.svg';
import { Button } from '@/components/button';
import { Icon, IconSize } from '@/components/icon';
import {
  deviceTypesText, inPageLanguage, matterTypeLockText, matterTypeRefusalText,
} from '../../utils';
import type { MatterTypeProps } from './types';

export const MatterType = ({ part, matterTypes }: MatterTypeProps) => {
  const { t, i18n } = useTranslation();
  const [isOpened, setIsOpened] = useState(false);
  const listId = useId();
  const {
    choices, locked, changingOf, refusal, onChange,
  } = matterTypes;
  const options = choices[part.configurator_type] ?? [];
  const chosen = options.find((choice) => choice.id === part.matter_type);
  const isChanging = changingOf === part.key;
  const isClosed = locked !== null || changingOf !== null;

  let note = '';
  if (isChanging) {
    note = t('matter-bridge.labels.matter-type-changing');
  } else if (refusal?.key === part.key) {
    note = matterTypeRefusalText(refusal.refusal, t);
  }

  return (
    <span className="matterBridge-matterType">
      <span className="matterBridge-matterTypeLine">
        <span>
          {chosen && `${inPageLanguage(chosen.label, i18n.language)}, `}
          {deviceTypesText(part.matter.device_types)}
        </span>
        <Button
          variant="secondary"
          size="small"
          label={t(`matter-bridge.buttons.matter-type-${isOpened ? 'collapse' : 'change'}`)}
          aria-expanded={isOpened}
          aria-controls={listId}
          data-nocopy
          onClick={() => setIsOpened(!isOpened)}
        />
      </span>
      <span className="matterBridge-detailsNote" role="status" data-nocopy>{note}</span>
      {isOpened && (
        <span className="matterBridge-matterTypeList" id={listId} data-nocopy>
          {locked && (
            <span className="matterBridge-detailsNote matterBridge-matterTypeLocked">
              <Icon icon={LockIcon} size={IconSize.Small} />
              {matterTypeLockText(locked.code, t)}
            </span>
          )}
          {options.map((choice) => {
            const isCurrent = choice.id === part.matter_type;
            return (
              <span className="matterBridge-matterTypeOption" key={choice.id}>
                <button
                  type="button"
                  className={classNames('matterBridge-matterTypeChoice', {
                    'matterBridge-matterTypeChoiceCurrent': isCurrent,
                  })}
                  aria-current={isCurrent ? 'true' : undefined}
                  aria-disabled={isClosed && !isCurrent ? 'true' : undefined}
                  onClick={() => {
                    if (!isCurrent && !isClosed) {
                      onChange(part, choice.id);
                    }
                  }}
                >
                  <span className="matterBridge-matterTypeMark">
                    {isCurrent && <Icon icon={CheckIcon} />}
                  </span>
                  <span>{inPageLanguage(choice.label, i18n.language)}</span>
                  <span className="matterBridge-detailsNote">{deviceTypesText(choice.device_types)}</span>
                </button>
              </span>
            );
          })}
        </span>
      )}
    </span>
  );
};
