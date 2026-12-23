// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import PlusIcon from '@/assets/icons/plus.svg';
import { Icon } from './icon';
import { IconSize } from './types';

const getSvg = (container: HTMLElement) => container.querySelector('svg');

describe('Icon', () => {
  test('renders 18 px by default', () => {
    const { container } = render(<Icon icon={PlusIcon} />);
    const svg = getSvg(container);
    expect(svg.getAttribute('width')).toBe('18');
    expect(svg.getAttribute('height')).toBe('18');
    expect(svg.style.width).toBe('18px');
    expect(svg.style.height).toBe('18px');
  });

  test('renders the requested size from IconSize', () => {
    const { container } = render(<Icon icon={PlusIcon} size={IconSize.Large} />);
    const svg = getSvg(container);
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('height')).toBe('24');
    expect(svg.style.width).toBe('24px');
    expect(svg.style.height).toBe('24px');
  });

  test('hides a decorative icon from screen readers', () => {
    const { container } = render(<Icon icon={PlusIcon} />);
    const svg = getSvg(container);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.hasAttribute('aria-label')).toBe(false);
  });

  test('exposes a labelled icon as img with its label', () => {
    render(<Icon icon={PlusIcon} label="Add item" />);
    const img = screen.getByRole('img', { name: 'Add item' });
    expect(img.hasAttribute('aria-hidden')).toBe(false);
  });

  test('passes className through without changing the size', () => {
    const { container } = render(<Icon icon={PlusIcon} size={IconSize.Small} className="custom" />);
    const svg = getSvg(container);
    expect(svg.classList.contains('custom')).toBe(true);
    expect(svg.getAttribute('width')).toBe(String(IconSize.Small));
    expect(svg.style.width).toBe(`${IconSize.Small}px`);
    expect(svg.style.height).toBe(`${IconSize.Small}px`);
  });
});
