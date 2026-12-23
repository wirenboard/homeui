import { observer } from 'mobx-react-lite';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import AccessPointIcon from '@/assets/icons/acces-point.svg';
import CanIcon from '@/assets/icons/can.svg';
import EthernetIcon from '@/assets/icons/ethernet.svg';
import SignalIcon from '@/assets/icons/signal.svg';
import WarnIcon from '@/assets/icons/warn.svg';
import WifiIcon from '@/assets/icons/wifi.svg';
import { Icon } from '@/components/icon';
import { NetworkType } from '@/pages/settings/network-connections/stores/types';
import { type ConnectionItemProps } from './types';
import './styles.css';

export const ConnectionItem = observer(({ connection }: ConnectionItemProps) => {
  const { t } = useTranslation();

  const icon = useMemo(() => {
    switch (connection.data.type) {
      case NetworkType.Wifi:
        return WifiIcon;
      case NetworkType.Modem:
        return SignalIcon;
      case NetworkType.Ethernet:
        return EthernetIcon;
      case NetworkType.WifiAp:
        return AccessPointIcon;
      case NetworkType.Can:
        return CanIcon;
      default:
        return WarnIcon;
    }
  }, [connection.data.type]);

  return (
    <div className={'connectionItem ' + connection.state}>
      <Icon icon={icon} className="connectionItem-icon" />
      <div>
        {!!connection.name && <b>{connection.name}</b>}
        {!!connection.description && <div>{t(connection.description)}</div>}
        {(connection.operator || connection.signalQuality || connection.accessTechnologies) && (
          <div>{connection.operator} - {connection.signalQuality}% ({connection.accessTechnologies})</div>
        )}
        {!connection.withAutoconnect && <div>{t('network-connections.labels.manual-connect')}</div>}
      </div>
    </div>
  );
});
