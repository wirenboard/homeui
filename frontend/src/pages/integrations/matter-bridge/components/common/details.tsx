import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronUpIcon from '@/assets/icons/chevron-up.svg';
import CopyIcon from '@/assets/icons/copy.svg';
import { useCopy } from '../../hooks';
import { detailsText } from '../../utils';
import { StatusLine } from './status-line';
import type {
  DetailsFactsProps, DetailsProps, DetailsSectionProps, DetailsToggleProps,
} from './types';
import './styles.css';

export const DetailsToggle = ({ isOpened, label, onToggle }: DetailsToggleProps) => (
  <button
    type="button"
    className="matterBridge-detailsToggle"
    aria-expanded={isOpened}
    aria-label={label}
    onClick={onToggle}
  >
    {isOpened ? <ChevronUpIcon aria-hidden="true" /> : <ChevronDownIcon aria-hidden="true" />}
  </button>
);

export const Section = ({ title, children }: DetailsSectionProps) => (
  <section className="matterBridge-detailsSection">
    <h4 className="matterBridge-detailsHeading">{title}</h4>
    {children}
  </section>
);

/** Where any row has a sign, every name keeps its place, so the names stay in one column. */
export const Facts = ({ rows }: DetailsFactsProps) => {
  const hasSigns = rows.some(([, , status]) => status);
  return (
    <dl className="matterBridge-facts">
      {rows.map(([name, value, status], order) => (
        // With its place: two commands of one second carry the same label.
        <div className="matterBridge-fact" key={`${String(name)}-${order}`}>
          <dt>{hasSigns ? <StatusLine status={status ?? 'ok'}>{name}</StatusLine> : name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export const Details = ({ title, children, footer }: DetailsProps) => {
  const { t } = useTranslation();
  const body = useRef<HTMLDivElement>(null);
  const [isCopied, copy] = useCopy(() => detailsText(title, body.current));

  return (
    <div className="matterBridge-details">
      <button
        type="button"
        className="matterBridge-detailsCopy"
        title={t(isCopied ? 'matter-bridge.buttons.copied' : 'matter-bridge.buttons.copy')}
        aria-label={t('matter-bridge.buttons.copy')}
        onClick={copy}
      >
        {isCopied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </button>
      {/* The icon changes for the eye; this says the same to a screen reader. */}
      <span className="sr-only" role="status">{isCopied ? t('matter-bridge.labels.copied') : ''}</span>
      <div ref={body} className="matterBridge-detailsBody">{children}</div>
      {footer && <div className="matterBridge-detailsFooter">{footer}</div>}
    </div>
  );
};
