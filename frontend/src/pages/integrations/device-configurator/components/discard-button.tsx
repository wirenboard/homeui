import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Confirm } from '@/components/confirm';
import type { DiscardButtonProps } from '../types';

export const DiscardButton = ({ size, onDiscard }: DiscardButtonProps) => {
  const { t } = useTranslation();
  const [isOpened, setIsOpened] = useState(false);

  return (
    <>
      <Button
        size={size}
        variant="secondary"
        label={t('configurator.buttons.discard')}
        aria-haspopup="dialog"
        onClick={() => setIsOpened(true)}
      />
      <Confirm
        isOpened={isOpened}
        heading={t('configurator.labels.discard-title')}
        variant="danger"
        acceptLabel={t('configurator.buttons.discard')}
        cancelLabel={t('configurator.buttons.keep-editing')}
        closeCallback={() => setIsOpened(false)}
        confirmCallback={() => {
          onDiscard();
          setIsOpened(false);
        }}
      >
        {t('configurator.labels.discard-prompt')}
      </Confirm>
    </>
  );
};
