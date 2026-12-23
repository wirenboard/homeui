import { IconSize } from '@/components/icon';
import { type ButtonIconSizeOptions } from './types';

// A bare icon in a bordered square button looks lost at the small size, so it gets the medium one
export const getButtonIconSize = ({ label, size, isOutlined }: ButtonIconSizeOptions) =>
  (!label && size !== 'small' && !isOutlined ? IconSize.Medium : IconSize.Small);
