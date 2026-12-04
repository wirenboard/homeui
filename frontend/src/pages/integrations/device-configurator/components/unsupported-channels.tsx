import { useTranslation } from 'react-i18next';
import { CollapsiblePanel } from '@/components/collapsible-panel';
import type { UnsupportedChannelsProps } from '../types';

export const UnsupportedChannels = ({ items }: UnsupportedChannelsProps) => {
  const { t } = useTranslation();

  if (!items.length) {
    return null;
  }

  return (
    <CollapsiblePanel title={t('configurator.labels.unsupported', { count: items.length })} isCollapsed>
      <ul className="configurator-channels">
        {items.map((item) => (
          <li key={item.id} className="configurator-channel configurator-channelHead">
            <span>{item.name}</span>
            <span>{item.reason}</span>
          </li>
        ))}
      </ul>
    </CollapsiblePanel>
  );
};
