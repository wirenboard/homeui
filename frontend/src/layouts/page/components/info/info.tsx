import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import InfoIcon from '@/assets/icons/info.svg';
import { Popup } from '@/components/popup';
import './styles.css';

// eslint-disable-next-line no-unused-vars
export const Info = ({ link }: { link?: string }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popup
      isOpen={isOpen}
      content={
        <div className="info-container">

          <a href={`https://z-wave.me/manual/wb7/`} className="info-link" target="_blank">
            {t('page.labels.documentation')}
          </a>

          <a href="https://help.z-wave.me" className="info-link" target="_blank">
            {t('page.labels.support')}
          </a>
        </div>
      }
      onOpenChange={setIsOpen}
    >
      <InfoIcon className="info-icon" />
    </Popup>
  );
};
