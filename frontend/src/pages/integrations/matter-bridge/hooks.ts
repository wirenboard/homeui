import { format, formatDistance } from 'date-fns';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLanguage } from '@/i18n/languages';
import { copyToClipboard } from '@/utils/clipboard';

/** "Ago" is counted from `now`, the controller's clock, which the browser's may be hours away from. */
export const useTimes = (now: number) => {
  const { i18n } = useTranslation();
  const { dateLocale: locale, dateFormat: dayFormat } = getLanguage(i18n.language);

  return {
    ago: (at: number) => formatDistance(at, now, { locale, addSuffix: true }),
    span: (at: number) => formatDistance(at, now, { locale }),
    day: (at: number) => format(at, dayFormat),
    minute: (at: number) => format(at, `${dayFormat}, HH:mm`),
    second: (at: number) => format(at, `${dayFormat}, HH:mm:ss`),
    longDay: (at: number) => format(at, 'd MMMM yyyy', { locale }),
  };
};

const COPIED_MS = 2000;

export const useCopy = (text: () => string) => {
  const [isCopied, setCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => {
    copyToClipboard(text());
    setCopied(true);
  };

  return [isCopied, copy] as const;
};

/** By the id of a row and not by its place: a row that leaves must not hand its open details to the one below it. */
export const useOpened = <Id extends number | string>() => {
  const [opened, setOpened] = useState<Id[]>([]);
  const toggle = (id: Id) => setOpened((before) => (
    before.includes(id) ? before.filter((one) => one !== id) : [...before, id]
  ));

  return [(id: Id) => opened.includes(id), toggle] as const;
};

// Re-renders once a second while asked to, so a countdown moves between the polls.
export const useSecondTicks = (isTicking: boolean) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!isTicking) {
      return undefined;
    }
    const timer = setInterval(() => setTick((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, [isTicking]);
};
