import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import MoreIcon from '@/assets/icons/more.svg';
import { Button } from '@/components/button';
import { Popup } from '@/components/popup';
import { FabricMenuAction, type FabricMenuProps } from './types';
import './styles.css';

export const FabricMenu = ({ label, onChoose }: FabricMenuProps) => {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);

  const choose = (action: FabricMenuAction) => {
    setOpen(false);
    onChoose(action);
  };

  // Draw the menu through a portal: inside a table cell, `.wb-tableCell * { z-index: 1 }` puts the next rows over it.
  return (
    <Popup
      isOpen={isOpen}
      placement="bottom-end"
      content={(
        <div className="matterBridge-fabricMenuContent">
          <button
            type="button"
            className="matterBridge-fabricMenuItem"
            onClick={() => choose(FabricMenuAction.SetLocalFabricLabel)}
          >
            {t('matter-bridge.buttons.set-label')}
          </button>

          <button
            type="button"
            className="matterBridge-fabricMenuItem matterBridge-fabricMenuItemDanger"
            onClick={() => choose(FabricMenuAction.Unpair)}
          >
            {t('matter-bridge.buttons.unpair')}
          </button>
        </div>
      )}
      onOpenChange={setOpen}
    >
      <Button
        size="small"
        type="button"
        variant="secondary"
        icon={<MoreIcon />}
        aria-label={t('matter-bridge.buttons.fabric-actions', { label })}
        isOutlined
      />
    </Popup>
  );
};
