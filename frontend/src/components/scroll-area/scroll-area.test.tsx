// @vitest-environment happy-dom
import { act, render, fireEvent } from '@testing-library/react';
import { ScrollArea } from './scroll-area';

const observers: { callback: () => void; disconnect: ReturnType<typeof vi.fn> }[] = [];

vi.stubGlobal('ResizeObserver', class {
  callback: () => void;
  disconnect = vi.fn();
  constructor(callback: () => void) {
    this.callback = callback;
    observers.push(this);
  }
  observe() {}
});

const setSizes = (viewport: HTMLElement, sizes: { scrollHeight: number; clientHeight: number }) => {
  Object.defineProperty(viewport, 'scrollHeight', { configurable: true, value: sizes.scrollHeight });
  Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: sizes.clientHeight });
};

const renderArea = () => {
  const view = render(<ScrollArea className="custom"><p>Content</p></ScrollArea>);
  const viewport = view.container.querySelector('.scrollArea-viewport') as HTMLElement;
  return { ...view, viewport };
};

describe('ScrollArea', () => {
  beforeEach(() => {
    observers.length = 0;
  });

  test('renders content inside a scrolling viewport and applies className', () => {
    const { container, getByText } = renderArea();
    expect(container.querySelector('.scrollArea.custom')).toBeTruthy();
    expect(getByText('Content').closest('.scrollArea-viewport')).toBeTruthy();
  });

  test('shows no thumb while content fits', () => {
    const { container, viewport } = renderArea();
    setSizes(viewport, { scrollHeight: 100, clientHeight: 100 });

    act(() => observers.at(-1).callback());

    expect(container.querySelector('.scrollArea-thumb')).toBeNull();
  });

  test('sizes and places the decorative thumb from the scroll position', () => {
    const { container, viewport } = renderArea();
    setSizes(viewport, { scrollHeight: 400, clientHeight: 100 });
    viewport.scrollTop = 300;

    fireEvent.scroll(viewport);

    const thumb = container.querySelector('.scrollArea-thumb') as HTMLElement;
    expect(thumb.getAttribute('aria-hidden')).toBe('true');
    expect(thumb.style.height).toBe('25px');
    expect(thumb.style.transform).toBe('translateY(75px)');
  });

  test('marks the edges that have content hidden behind them', () => {
    const { container, viewport } = renderArea();
    const area = container.querySelector('.scrollArea');
    setSizes(viewport, { scrollHeight: 400, clientHeight: 100 });

    viewport.scrollTop = 0;
    fireEvent.scroll(viewport);
    expect(area.classList.contains('scrollArea-hasMoreAbove')).toBe(false);
    expect(area.classList.contains('scrollArea-hasMoreBelow')).toBe(true);

    viewport.scrollTop = 150;
    fireEvent.scroll(viewport);
    expect(area.classList.contains('scrollArea-hasMoreAbove')).toBe(true);
    expect(area.classList.contains('scrollArea-hasMoreBelow')).toBe(true);

    viewport.scrollTop = 300;
    fireEvent.scroll(viewport);
    expect(area.classList.contains('scrollArea-hasMoreAbove')).toBe(true);
    expect(area.classList.contains('scrollArea-hasMoreBelow')).toBe(false);
  });

  test('keeps the thumb visible while scrolling, then hides it again', () => {
    vi.useFakeTimers();
    const { container, viewport } = renderArea();
    setSizes(viewport, { scrollHeight: 400, clientHeight: 100 });

    fireEvent.scroll(viewport);
    expect(container.querySelector('.scrollArea-thumbVisible')).toBeTruthy();

    act(() => vi.advanceTimersByTime(1000));
    expect(container.querySelector('.scrollArea-thumbVisible')).toBeNull();
    vi.useRealTimers();
  });

  test('dragging the thumb scrolls the viewport proportionally', () => {
    const { container, viewport } = renderArea();
    setSizes(viewport, { scrollHeight: 400, clientHeight: 100 });
    fireEvent.scroll(viewport);
    const thumb = container.querySelector('.scrollArea-thumb') as HTMLElement;
    thumb.setPointerCapture = vi.fn();

    fireEvent.pointerDown(thumb, { clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(thumb, { clientY: 35, pointerId: 1 });
    fireEvent.pointerUp(thumb, { pointerId: 1 });

    expect(viewport.scrollTop).toBe(100);
  });

  test('disconnects the resize observer on unmount', () => {
    const { unmount } = renderArea();
    const observer = observers.at(-1);

    unmount();

    expect(observer.disconnect).toHaveBeenCalled();
  });
});
