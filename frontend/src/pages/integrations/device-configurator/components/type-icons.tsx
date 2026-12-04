import type { TypeIconsProps } from '../types';
import { TYPE_ICONS } from '../utils';

export const TypeIcons = ({ types }: TypeIconsProps) => (
  <span className="configurator-wbModelIcons" aria-hidden="true">
    {Array.from(new Set(types)).map((type) => {
      const Icon = TYPE_ICONS[type];
      return <Icon key={type} className="configurator-typeIcon" />;
    })}
  </span>
);
