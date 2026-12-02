import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import InfoIcon from '@/assets/icons/info.svg';
import { Popup } from '@/components/popup';
import './styles.css';

export const Info = ({ link }: { link?: string }) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popup
      isOpen={isOpen}
      content={
        <div className="info-container">
          {link && (
            <a href={link} className="info-link" target="_blank">
              {t('page.labels.documentation-current')}
            </a>
          )}

          <a href="mailto:support@oni-system.com" className="info-link">
            support@oni-system.com
          </a>

          <a href="https://oni-system.com/podderzhka/" className="info-link" target="_blank">
            https://oni-system.com/podderzhka/
          </a>

          <a href="tel:+74955027981" className="info-link">
            +7 (495) 502-79-81
          </a>

          <a href="tel:88002224205" className="info-link">
            8-800-222-42-05
          </a>
        </div>
      }
      onOpenChange={setIsOpen}
    >
      <InfoIcon className="info-icon" />
    </Popup>
  );
};
