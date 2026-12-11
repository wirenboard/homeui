import { type RefObject, useEffect, useState } from 'react';
import type { HorizontalOverflow, TabItem } from './types';

const EDGE_GAP = 32;

const isOverflowing = (list: HTMLElement) => list.scrollWidth > list.clientWidth;

export const useHorizontalOverflow = (
  listRef: RefObject<HTMLElement>,
  isEnabled: boolean,
  items: TabItem[],
  activeTab: unknown,
): HorizontalOverflow => {
  const [overflow, setOverflow] = useState<HorizontalOverflow>({ isStartHidden: false, isEndHidden: false });

  useEffect(() => {
    const list = listRef.current;
    if (!isEnabled || !list) return;

    const updateOverflow = () => {
      const isStartHidden = list.scrollLeft > 1;
      const isEndHidden = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
      setOverflow((prev) => (prev.isStartHidden === isStartHidden && prev.isEndHidden === isEndHidden
        ? prev
        : { isStartHidden, isEndHidden }));
    };

    const scrollByWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !isOverflowing(list)) return;
      const maxScrollLeft = list.scrollWidth - list.clientWidth;
      const canScroll = event.deltaY < 0 ? list.scrollLeft > 0 : list.scrollLeft < maxScrollLeft - 1;
      if (!canScroll) return;
      event.preventDefault();
      list.scrollLeft += event.deltaY;
    };

    const resizeObserver = new ResizeObserver(updateOverflow);
    resizeObserver.observe(list);
    Array.from(list.children).forEach((child) => resizeObserver.observe(child));
    list.addEventListener('scroll', updateOverflow, { passive: true });
    list.addEventListener('wheel', scrollByWheel, { passive: false });
    updateOverflow();

    return () => {
      resizeObserver.disconnect();
      list.removeEventListener('scroll', updateOverflow);
      list.removeEventListener('wheel', scrollByWheel);
    };
  }, [isEnabled, items]);

  useEffect(() => {
    const list = listRef.current;
    const activeButton = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!isEnabled || !activeButton || !isOverflowing(list)) return;

    const listRect = list.getBoundingClientRect();
    const tabRect = activeButton.getBoundingClientRect();
    if (tabRect.left < listRect.left + EDGE_GAP) {
      list.scrollBy({ left: tabRect.left - listRect.left - EDGE_GAP, behavior: 'smooth' });
    } else if (tabRect.right > listRect.right - EDGE_GAP) {
      list.scrollBy({ left: tabRect.right - listRect.right + EDGE_GAP, behavior: 'smooth' });
    }
  }, [isEnabled, activeTab]);

  return overflow;
};
