import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import CheckIcon from '@/assets/icons/check.svg';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronUpIcon from '@/assets/icons/chevron-up.svg';
import CopyIcon from '@/assets/icons/copy.svg';
import { useCopy } from '../hooks';
import type {
  DetailsFactsProps, DetailsProps, DetailsSectionProps, DetailsToggleProps,
} from '../types';
import { detailsText } from '../utils';
import { StatusLine } from './status-line';

export const DetailsToggle = ({ isOpened, label, onToggle }: DetailsToggleProps) => (
  <button
    type="button"
    className="matter-detailsToggle"
    aria-expanded={isOpened}
    aria-label={label}
    onClick={onToggle}
  >
    {isOpened ? <ChevronUpIcon aria-hidden="true" /> : <ChevronDownIcon aria-hidden="true" />}
  </button>
);

export const Section = ({ title, children }: DetailsSectionProps) => (
  <section className="matter-detailsSection">
    <h4 className="matter-detailsHeading">{title}</h4>
    {children}
  </section>
);

/** Where any row says how it came out, every name keeps the place of a sign, so the names stay in one column. */
export const Facts = ({ rows }: DetailsFactsProps) => {
  const hasSigns = rows.some(([, , status]) => status);
  return (
    <dl className="matter-facts">
      {rows.map(([name, value, status], order) => (
        // With its place: two commands of one second carry the same label.
        <div className="matter-fact" key={`${String(name)}-${order}`}>
          <dt>{hasSigns ? <StatusLine status={status ?? 'ok'}>{name}</StatusLine> : name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

/** The button in the corner copies the details as text, to send to support what the page says. */
export const Details = ({ title, children, footer }: DetailsProps) => {
  const { t } = useTranslation();
  const body = useRef<HTMLDivElement>(null);
  const [isCopied, copy] = useCopy(() => detailsText(title, body.current));

  return (
    <div className="matter-details">
      <button
        type="button"
        className="matter-detailsCopy"
        title={t(isCopied ? 'matter.buttons.copied' : 'matter.buttons.copy')}
        aria-label={t('matter.buttons.copy')}
        onClick={copy}
      >
        {isCopied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </button>
      {/* The icon changes for the eye; this says the same to a screen reader. */}
      <span className="sr-only" role="status">{isCopied ? t('matter.labels.copied') : ''}</span>
      <div ref={body} className="matter-detailsBody">{children}</div>
      {footer && <div className="matter-detailsFooter">{footer}</div>}
    </div>
  );
};
