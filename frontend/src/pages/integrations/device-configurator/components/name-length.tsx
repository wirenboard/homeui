import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import type { NameLengthProps } from '../types';
import { cutName, MAX_NAME_LENGTH, nameLength, UNESCAPED } from '../utils';

export const NameLength = ({ name, isCounterShown = true }: NameLengthProps) => {
  const { t } = useTranslation();
  const length = nameLength(name);
  const isLong = length > MAX_NAME_LENGTH;
  const isFull = length === MAX_NAME_LENGTH;

  if (!isLong && !isFull && !isCounterShown) {
    return null;
  }

  return (
    <div className={classNames('configurator-nameLength', { 'configurator-nameLengthOver': isLong || isFull })}>
      {isLong && <span>{t('configurator.labels.name-long', { ...UNESCAPED, name: cutName(name) })}</span>}
      {isFull && <span>{t('configurator.labels.name-limit', { max: MAX_NAME_LENGTH })}</span>}
      <span className="configurator-nameCount">{`${length}/${MAX_NAME_LENGTH}`}</span>
    </div>
  );
};
