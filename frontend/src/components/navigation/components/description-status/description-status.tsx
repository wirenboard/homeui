import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from 'react-responsive';
import { MAX_TABLET_WIDTH } from '@/common/breakpoints';
import { Tooltip } from '@/components/tooltip';
import type { DescriptionStatusProps } from './types';
import './styles.css';

export const DescriptionStatus = ({ isConnected, isReconnecting, isCompact, description }: DescriptionStatusProps) => {
  const { t } = useTranslation();
  const showBurgerMenu = useMediaQuery({ maxWidth: MAX_TABLET_WIDTH });

  const statusKey = isReconnecting ? 'reconnecting' : isConnected ? 'active' : 'inactive';
  const statusText = t(`navigation.connection.${statusKey}`);
  const badgeClasses = {
    'descriptionStatus-statusConnectedBadge': isConnected && !isReconnecting,
    'descriptionStatus-statusDisconnectedBadge': !isConnected && !isReconnecting,
    'descriptionStatus-statusReconnectingBadge': !!isReconnecting,
  };

  return (
    <div
      className={classNames('descriptionStatus', {
        'descriptionStatus-mobile': showBurgerMenu,
      })}
    >
      {isCompact
        ? (
          <Tooltip
            text={statusText}
            className="descriptionStatus-tooltip"
          >
            <div
              className={classNames(
                'descriptionStatus-descriptionStatus',
                'descriptionStatus-descriptionStatusCompact',
                badgeClasses,
              )}
            >
            </div>
          </Tooltip>
        )
        : (
          <>
            {description
              ? (
                <>
                  <div className="descriptionStatus-description">
                    {description}
                  </div>
                  <div
                    className={classNames('descriptionStatus-descriptionStatus', badgeClasses)}
                  >
                  </div>
                </>
              )
              : (
                <div
                  className={classNames('descriptionStatus-status', {
                    'descriptionStatus-statusConnected': isConnected && !isReconnecting,
                    'descriptionStatus-statusDisconnected': !isConnected && !isReconnecting,
                    'descriptionStatus-statusReconnecting': !!isReconnecting,
                  })}
                >
                  {statusText}
                </div>
              )
            }
          </>
        )}
    </div>
  );
};
