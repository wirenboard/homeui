import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import FileJsonIcon from '@/assets/icons/file-json.svg';
import { Button } from '@/components/button';
import { Confirm } from '@/components/confirm';
import { Popup } from '@/components/popup';
import type { ConfigFileMenuProps } from '../types';

export const ConfigFileMenu = ({
  size, exportTitle, isExportDisabled, isClearDisabled, onImport, onExport, onClear,
}: ConfigFileMenuProps) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isClearOpened, setIsClearOpened] = useState(false);

  const choose = (action: () => void) => {
    setIsOpen(false);
    action();
  };

  return (
    <>
      <Popup
        isOpen={isOpen}
        placement="bottom-end"
        content={(
          <div className="configurator-menu">
            <button type="button" className="configurator-menuItem" onClick={() => choose(onImport)}>
              {t('configurator.buttons.import')}
            </button>
            <button
              type="button"
              className="configurator-menuItem"
              disabled={isExportDisabled}
              title={exportTitle}
              onClick={() => choose(onExport)}
            >
              {t('configurator.buttons.export')}
            </button>
            <hr className="configurator-menuSeparator" />
            <button
              type="button"
              className="configurator-menuItem configurator-menuItemDanger"
              disabled={isClearDisabled}
              onClick={() => choose(() => setIsClearOpened(true))}
            >
              {t('configurator.buttons.clear-all')}
            </button>
          </div>
        )}
        onOpenChange={setIsOpen}
      >
        <Button
          className="configurator-fileButton"
          size={size}
          variant="secondary"
          icon={<FileJsonIcon />}
          aria-label={t('configurator.buttons.config-file')}
          title={t('configurator.buttons.config-file')}
        />
      </Popup>
      <Confirm
        isOpened={isClearOpened}
        heading={t('configurator.labels.clear-title')}
        variant="danger"
        acceptLabel={t('configurator.buttons.clear-all')}
        closeCallback={() => setIsClearOpened(false)}
        confirmCallback={() => {
          onClear();
          setIsClearOpened(false);
        }}
      >
        {t('configurator.labels.clear-prompt')}
      </Confirm>
    </>
  );
};
