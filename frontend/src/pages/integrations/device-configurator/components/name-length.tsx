import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import type { NameLengthProps } from '../types';
import { cutName, MAX_NAME_BYTES, nameBytes, UNESCAPED } from '../utils';

export const NameLength = ({ name, isCounterShown = true }: NameLengthProps) => {
  const { t } = useTranslation();
  const bytes = nameBytes(name);
  const isLong = bytes > MAX_NAME_BYTES;

  if (!isLong && !isCounterShown) {
    return null;
  }

  return (
    <div className={classNames('configurator-nameLength', { 'configurator-nameLengthOver': isLong })}>
      {isLong && <span>{t('configurator.labels.name-long', { ...UNESCAPED, name: cutName(name) })}</span>}
      <span className="configurator-nameCount">{`${bytes}/${MAX_NAME_BYTES}`}</span>
    </div>
  );
};
