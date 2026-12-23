// @vitest-environment happy-dom
import { act, render, screen, fireEvent } from '@testing-library/react';
import { Tree } from './tree';
import type { TreeItem } from './types';

const flat: TreeItem[] = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
];

const nested: TreeItem[] = [
  {
    id: 'parent',
    label: 'Parent',
    children: [
      { id: 'child1', label: 'Child 1' },
      { id: 'child2', label: 'Child 2' },
    ],
  },
  { id: 'solo', label: 'Solo' },
];

const data: TreeItem[] = [
  { id: 'port', label: 'Port', children: [{ id: 'device', label: 'Device' }] },
  { id: 'empty', label: 'Empty port', children: [] },
];

const getItem = (label: string) => screen.getByText(label).closest('[role="treeitem"]');
const getItemButton = (label: string) => screen.getByText(label).closest('button');
const getToggle = (label: string) => getItem(label).querySelector('.tree-collapseButton') as HTMLElement;

describe('Tree', () => {
  test('renders all items', () => {
    render(<Tree data={flat} />);
    expect(screen.getByText('Alpha')).toBeDefined();
    expect(screen.getByText('Beta')).toBeDefined();
    expect(screen.getByText('Gamma')).toBeDefined();
  });

  test('has tree role', () => {
    render(<Tree data={flat} />);
    expect(screen.getByRole('tree')).toBeDefined();
  });

  test('renders treeitems', () => {
    render(<Tree data={flat} />);
    expect(screen.getAllByRole('treeitem')).toHaveLength(3);
  });

  test('applies size class', () => {
    const { container } = render(<Tree data={flat} size="small" />);
    expect(container.querySelector('.tree-s')).toBeTruthy();
  });

  test('renders nested children', () => {
    render(<Tree data={nested} />);
    expect(screen.getByText('Parent')).toBeDefined();
    expect(screen.getByText('Child 1')).toBeDefined();
    expect(screen.getByText('Child 2')).toBeDefined();
  });

  test('collapses children on chevron click', () => {
    render(<Tree data={nested} />);
    expect(screen.getByText('Child 1')).toBeDefined();

    const collapseBtn = document.querySelector('.tree-collapseButton');
    fireEvent.click(collapseBtn);

    expect(screen.queryByText('Child 1')).toBeNull();
  });

  test('expands children on second chevron click', () => {
    render(<Tree data={nested} />);
    const collapseBtn = document.querySelector('.tree-collapseButton');

    fireEvent.click(collapseBtn);
    expect(screen.queryByText('Child 1')).toBeNull();

    fireEvent.click(collapseBtn);
    expect(screen.getByText('Child 1')).toBeDefined();
  });

  test('keyboard ArrowLeft on the branch row collapses it', () => {
    render(<Tree data={nested} />);

    fireEvent.keyDown(screen.getByText('Parent').closest('button'), { key: 'ArrowLeft' });
    expect(screen.queryByText('Child 1')).toBeNull();
  });

  test('calls onItemClick when item clicked', () => {
    const onClick = vi.fn();
    render(<Tree data={flat} onItemClick={onClick} />);
    fireEvent.click(screen.getByText('Beta'));
    expect(onClick).toHaveBeenCalledWith(flat[1]);
  });

  test('highlights first item by default (uncontrolled)', () => {
    const { container } = render(<Tree data={flat} />);
    expect(container.querySelector('.tree-itemActive')).toBeTruthy();
  });

  test('controlled activeId highlights correct item', () => {
    const { container } = render(<Tree data={flat} activeId="b" />);
    const activeItem = container.querySelector('.tree-itemActive');
    expect(activeItem).toBeTruthy();
    expect(activeItem!.textContent).toContain('Beta');
  });

  test('keeps a collapsed node collapsed when the parent re-renders with a new activeId', () => {
    const { rerender } = render(<Tree data={nested} activeId="solo" />);
    const collapseBtn = document.querySelector('.tree-collapseButton');
    fireEvent.click(collapseBtn);
    expect(screen.queryByText('Child 1')).toBeNull();

    rerender(<Tree data={[...nested]} activeId="parent" />);

    expect(screen.queryByText('Child 1')).toBeNull();
  });

  test('disables all items', () => {
    render(<Tree data={flat} isDisabled />);
    screen.getAllByRole('treeitem').forEach((item) => {
      const btn = item.querySelector('button') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });
  });

  describe('selectable mode', () => {
    test('renders checkboxes', () => {
      render(
        <Tree data={flat} selectedIds={new Set()} selectable onSelectionChange={vi.fn()} />,
      );
      expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    });

    test('checks selected items', () => {
      render(
        <Tree data={flat} selectedIds={new Set(['b'])} selectable onSelectionChange={vi.fn()} />,
      );
      const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
      expect(checkboxes[0].checked).toBe(false);
      expect(checkboxes[1].checked).toBe(true);
      expect(checkboxes[2].checked).toBe(false);
    });

    test('toggles selection on click', () => {
      const onChange = vi.fn();
      render(
        <Tree data={flat} selectedIds={new Set()} selectable onSelectionChange={onChange} />,
      );
      fireEvent.click(screen.getByText('Alpha'));
      expect(onChange).toHaveBeenCalledWith(new Set(['a']));
    });

    test('deselects on click when already selected', () => {
      const onChange = vi.fn();
      render(
        <Tree data={flat} selectedIds={new Set(['a'])} selectable onSelectionChange={onChange} />,
      );
      fireEvent.click(screen.getByText('Alpha'));
      expect(onChange).toHaveBeenCalledWith(new Set());
    });

    test('selects all children when parent clicked', () => {
      const onChange = vi.fn();
      render(
        <Tree data={nested} selectedIds={new Set()} selectable onSelectionChange={onChange} />,
      );
      fireEvent.click(screen.getByText('Parent'));
      expect(onChange).toHaveBeenCalledWith(new Set(['child1', 'child2']));
    });

    test('deselects all children when fully-selected parent clicked', () => {
      const onChange = vi.fn();
      render(
        <Tree data={nested} selectedIds={new Set(['child1', 'child2'])} selectable onSelectionChange={onChange} />,
      );
      fireEvent.click(screen.getByText('Parent'));
      expect(onChange).toHaveBeenCalledWith(new Set());
    });

    test('no active highlight in selectable mode', () => {
      const { container } = render(
        <Tree data={flat} selectedIds={new Set()} selectable onSelectionChange={vi.fn()} />,
      );
      expect(container.querySelector('.tree-itemActive')).toBeNull();
    });
  });
});

describe('Tree accessibility', () => {
  test('exposes level, position and set size on every treeitem', () => {
    render(<Tree data={nested} />);

    expect(getItem('Parent').getAttribute('aria-level')).toBe('1');
    expect(getItem('Parent').getAttribute('aria-posinset')).toBe('1');
    expect(getItem('Parent').getAttribute('aria-setsize')).toBe('2');
    expect(getItem('Child 2').getAttribute('aria-level')).toBe('2');
    expect(getItem('Child 2').getAttribute('aria-posinset')).toBe('2');
    expect(getItem('Child 2').getAttribute('aria-setsize')).toBe('2');
  });

  test('aria-expanded is set only on branch nodes and follows the collapse toggle', () => {
    render(<Tree data={nested} />);
    expect(getItem('Parent').getAttribute('aria-expanded')).toBe('true');
    expect(getItem('Solo').hasAttribute('aria-expanded')).toBe(false);

    fireEvent.click(getItem('Parent').querySelector('.tree-collapseButton'));

    expect(getItem('Parent').getAttribute('aria-expanded')).toBe('false');
  });

  test('collapse toggle is hidden from assistive tech, so a row is named by its label alone', () => {
    render(<Tree data={nested} />);

    expect(getItem('Parent').querySelector('.tree-collapseButton').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button', { name: 'Parent' })).toBe(getItemButton('Parent'));
  });

  test('ariaLabel names the tree', () => {
    render(<Tree data={nested} ariaLabel="Devices" />);

    expect(screen.getByRole('tree', { name: 'Devices' })).toBeDefined();
  });

  test('marks only the active item as selected in single-select mode', () => {
    render(<Tree data={nested} activeId="child1" />);
    expect(getItem('Child 1').getAttribute('aria-selected')).toBe('true');
    expect(getItem('Parent').getAttribute('aria-selected')).toBe('false');
  });

  test('selectable mode: tree is multiselectable and items expose aria-checked incl. mixed', () => {
    render(
      <Tree data={nested} selectedIds={new Set(['child1'])} selectable onSelectionChange={vi.fn()} />,
    );
    expect(screen.getByRole('tree').getAttribute('aria-multiselectable')).toBe('true');
    expect(getItem('Parent').getAttribute('aria-checked')).toBe('mixed');
    expect(getItem('Child 1').getAttribute('aria-checked')).toBe('true');
    expect(getItem('Child 2').getAttribute('aria-checked')).toBe('false');
    expect(getItem('Parent').hasAttribute('aria-selected')).toBe(false);
  });

  test('only one item is in the tab order (roving tabindex), defaulting to the active item', () => {
    render(<Tree data={nested} activeId="child2" />);
    expect(getItemButton('Child 2').tabIndex).toBe(0);
    expect(getItemButton('Parent').tabIndex).toBe(-1);
    expect(getItemButton('Solo').tabIndex).toBe(-1);
  });

  test('collapse toggles stay out of the tab order, so the tree is a single tab stop', () => {
    const { container } = render(<Tree data={nested} />);
    const tabStops = Array.from(container.querySelectorAll<HTMLElement>('button, [role="button"]'))
      .filter((element) => element.tabIndex >= 0);
    expect(tabStops).toHaveLength(1);
  });

  test('ArrowDown / ArrowUp / Home / End move focus between visible items', () => {
    render(<Tree data={nested} />);
    act(() => getItemButton('Parent').focus());

    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(getItemButton('Child 1'));

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(document.activeElement).toBe(getItemButton('Solo'));

    fireEvent.keyDown(document.activeElement, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(getItemButton('Child 2'));

    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(document.activeElement).toBe(getItemButton('Parent'));
    expect(getItemButton('Parent').tabIndex).toBe(0);
  });

  test('ArrowLeft collapses an open branch, then ArrowRight expands it and moves into it', () => {
    render(<Tree data={nested} />);
    act(() => getItemButton('Parent').focus());

    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' });
    expect(getItem('Parent').getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Child 1')).toBeNull();

    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(getItem('Parent').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(getItemButton('Parent'));

    fireEvent.keyDown(document.activeElement, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(getItemButton('Child 1'));
  });

  test('after focus leaves the tree, the active item becomes the tab stop again', () => {
    render(
      <>
        <Tree data={nested} activeId="child1" />
        <button>Outside</button>
      </>,
    );
    act(() => getItemButton('Child 1').focus());
    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(getItemButton('Solo').tabIndex).toBe(0);

    act(() => screen.getByText('Outside').focus());

    expect(getItemButton('Child 1').tabIndex).toBe(0);
    expect(getItemButton('Solo').tabIndex).toBe(-1);
  });

  test('ArrowLeft on a child moves focus to its parent', () => {
    render(<Tree data={nested} />);
    act(() => getItemButton('Child 2').focus());

    fireEvent.keyDown(document.activeElement, { key: 'ArrowLeft' });

    expect(document.activeElement).toBe(getItemButton('Parent'));
  });

  test('disabled tree marks items aria-disabled and blocks the collapse toggle', () => {
    render(<Tree data={nested} isDisabled />);
    const toggle = getItem('Parent').querySelector('.tree-collapseButton') as HTMLElement;

    fireEvent.click(toggle);

    expect(getItem('Parent').getAttribute('aria-disabled')).toBe('true');
    expect(toggle.tabIndex).toBe(-1);
    expect(screen.getByText('Child 1')).toBeDefined();
  });
});

describe('Tree collapsing', () => {
  test('controlled: hides children of ids in collapsedIds and reports toggles without changing itself', () => {
    const onCollapseChange = vi.fn();
    render(<Tree data={data} collapsedIds={new Set(['port'])} onCollapseChange={onCollapseChange} />);
    expect(screen.queryByText('Device')).toBeNull();
    expect(getItem('Port').getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(getToggle('Port'));

    expect(onCollapseChange).toHaveBeenCalledWith(data[0], false);
    expect(screen.queryByText('Device')).toBeNull();
  });

  test('controlled: follows collapsedIds changes from the parent', () => {
    const { rerender } = render(<Tree data={data} collapsedIds={new Set(['port'])} />);
    rerender(<Tree data={data} collapsedIds={new Set()} />);
    expect(screen.getByText('Device')).toBeDefined();
  });

  test('controlled: a changed children count does not expand a collapsed node', () => {
    const { rerender } = render(<Tree data={data} collapsedIds={new Set(['port'])} />);
    const grown = [{ ...data[0], children: [...data[0].children, { id: 'device2', label: 'Device 2' }] }];

    rerender(<Tree data={grown} collapsedIds={new Set(['port'])} />);

    expect(screen.queryByText('Device 2')).toBeNull();
  });

  test('uncontrolled: still reports toggles through onCollapseChange', () => {
    const onCollapseChange = vi.fn();
    render(<Tree data={data} onCollapseChange={onCollapseChange} />);

    fireEvent.click(getToggle('Port'));

    expect(onCollapseChange).toHaveBeenCalledWith(data[0], true);
    expect(screen.queryByText('Device')).toBeNull();
  });

  test('an empty branch shows a disabled toggle, has no aria-expanded and selects the item on click', () => {
    const onItemClick = vi.fn();
    const onCollapseChange = vi.fn();
    render(<Tree data={data} onItemClick={onItemClick} onCollapseChange={onCollapseChange} />);
    const toggle = getToggle('Empty port');

    fireEvent.click(toggle);

    expect(toggle.classList.contains('tree-collapseButtonDisabled')).toBe(true);
    expect(getItem('Empty port').hasAttribute('aria-expanded')).toBe(false);
    expect(onCollapseChange).not.toHaveBeenCalled();
    expect(onItemClick).toHaveBeenCalledWith(data[1]);
  });

  test('a leaf icon is rendered decorative, in the slot sibling branches use for the toggle', () => {
    render(<Tree data={[...data, { id: 'settings', label: 'Settings', icon: <svg data-testid="gear" /> }]} />);
    const iconSlot = screen.getByTestId('gear').parentElement;

    expect(iconSlot.classList.contains('tree-itemIcon')).toBe(true);
    expect(iconSlot.getAttribute('aria-hidden')).toBe('true');
    expect(getItem('Settings').querySelector('.tree-itemButton').getAttribute('style'))
      .toBe(getItem('Port').querySelector('.tree-itemButton').getAttribute('style'));
  });

  test('collapsing the branch with the active item keeps one item tabbable', () => {
    render(<Tree data={data} activeId="device" collapsedIds={new Set(['port'])} />);
    const tabbable = screen.getAllByRole('treeitem')
      .map((item) => item.querySelector('.tree-itemButton') as HTMLButtonElement)
      .filter((button) => button.tabIndex === 0);
    expect(tabbable).toHaveLength(1);
  });
});
