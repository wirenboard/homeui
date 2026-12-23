import classNames from 'classnames';
import {
  useState,
  useCallback,
  useEffect,
  useRef,
  type PointerEvent,
  type PropsWithChildren,
} from 'react';
import type { ScrollAreaProps, ScrollHiddenContent, ScrollThumb } from './types';
import './styles.css';

const MIN_THUMB_HEIGHT = 24;
const SCROLLING_VISIBLE_MS = 800;

export const ScrollArea = ({ className, children }: PropsWithChildren<ScrollAreaProps>) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; startScrollTop: number } | null>(null);
  const scrollingTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [thumb, setThumb] = useState<ScrollThumb | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hiddenContent, setHiddenContent] = useState<ScrollHiddenContent>({ above: false, below: false });

  const updateThumb = useCallback(() => {
    const { scrollTop, scrollHeight, clientHeight } = viewportRef.current;
    if (scrollHeight <= clientHeight) {
      setThumb(null);
      setHiddenContent({ above: false, below: false });
      return;
    }
    const height = Math.max((clientHeight / scrollHeight) * clientHeight, MIN_THUMB_HEIGHT);
    const top = (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - height);
    setThumb({ top, height });
    setHiddenContent({ above: scrollTop > 0, below: scrollTop + clientHeight < scrollHeight - 1 });
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(updateThumb);
    observer.observe(viewportRef.current);
    observer.observe(contentRef.current);
    return () => {
      observer.disconnect();
      clearTimeout(scrollingTimerRef.current);
    };
  }, []);

  const handleScroll = () => {
    updateThumb();
    setIsScrolling(true);
    clearTimeout(scrollingTimerRef.current);
    scrollingTimerRef.current = setTimeout(() => setIsScrolling(false), SCROLLING_VISIBLE_MS);
  };

  const handlePointerDown = (ev: PointerEvent<HTMLDivElement>) => {
    ev.preventDefault();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    dragRef.current = { startY: ev.clientY, startScrollTop: viewportRef.current.scrollTop };
    setIsDragging(true);
  };

  const handlePointerMove = (ev: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !thumb) return;
    const { scrollHeight, clientHeight } = viewportRef.current;
    const scrollPerPixel = (scrollHeight - clientHeight) / (clientHeight - thumb.height);
    viewportRef.current.scrollTop = dragRef.current.startScrollTop
      + (ev.clientY - dragRef.current.startY) * scrollPerPixel;
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  return (
    <div
      className={classNames('scrollArea', className, {
        'scrollArea-hasMoreAbove': hiddenContent.above,
        'scrollArea-hasMoreBelow': hiddenContent.below,
      })}
    >
      <div ref={viewportRef} className="scrollArea-viewport" onScroll={handleScroll}>
        <div ref={contentRef}>{children}</div>
      </div>
      {thumb && (
        <div
          className={classNames('scrollArea-thumb', {
            'scrollArea-thumbVisible': isScrolling || isDragging,
          })}
          style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
          aria-hidden="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      )}
    </div>
  );
};
