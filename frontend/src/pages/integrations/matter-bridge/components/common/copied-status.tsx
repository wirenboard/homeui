import { useTranslation } from 'react-i18next';
import type { CopiedStatusProps } from './types';

export const CopiedStatus = ({ isCopied }: CopiedStatusProps) => {
  const { t } = useTranslation();
  return <span className="sr-only" role="status">{isCopied ? t('matter-bridge.labels.copied') : ''}</span>;
};
