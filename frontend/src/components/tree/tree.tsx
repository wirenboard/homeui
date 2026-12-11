import classNames from 'classnames';
import {
  useState, useEffect, useCallback, useMemo, useRef, type KeyboardEvent,
} from 'react';
import ChevronDownIcon from '@/assets/icons/chevron-down.svg';
import ChevronRightIcon from '@/assets/icons/chevron-right.svg';
import { Checkbox } from '@/components/checkbox';
import type { TreeItem, TreeNodeProps, TreeProps } from '@/components/tree/types';
import './styles.css';

function getAllLeafIds(item: TreeItem): string[] {
  if (!item.children?.length) {
    return [item.id];
  }
  return item.children.flatMap(getAllLeafIds);
}

function getVisibleIds(items: TreeItem[], collapsedIds: Set<string>): string[] {
  return items.flatMap((item) => [
    item.id,
    ...(item.children && !collapsedIds.has(item.id) ? getVisibleIds(item.children, collapsedIds) : []),
  ]);
}

type CheckState = 'checked' | 'unchecked' | 'indeterminate';

function getCheckState(item: TreeItem, selectedIds: Set<string>): CheckState {
  if (!item.children?.length) {
    return selectedIds.has(item.id) ? 'checked' : 'unchecked';
  }
  const leafIds = getAllLeafIds(item);
  const selectedCount = leafIds.filter((id) => selectedIds.has(id)).length;
  if (selectedCount === 0) return 'unchecked';
  if (selectedCount === leafIds.length) return 'checked';
  return 'indeterminate';
}

const TreeNode = ({
  item,
  level = 0,
  posInSet,
  setSize,
  active,
  focusedId,
  collapsedIds,
  isCollapseControlled,
  isDisabled,
  selectable,
  selectedIds,
  onItemClick,
  onItemToggle,
  onFocusItem,
  onSetCollapsed,
}: TreeNodeProps) => {
  const isBranch = item.children !== undefined;
  const childrenCount = item.children?.length ?? 0;
  const hasChildren = childrenCount > 0;
  const collapsed = collapsedIds.has(item.id);
  const isToggleDisabled = isDisabled || !hasChildren;
  const prevChildrenCount = useRef(childrenCount);

  useEffect(() => {
    if (!isCollapseControlled && childrenCount && prevChildrenCount.current !== childrenCount) {
      onSetCollapsed(item, false);
    }
    prevChildrenCount.current = childrenCount;
  }, [childrenCount]);

  const toggleCollapsed = () => {
    if (!isToggleDisabled) onSetCollapsed(item, !collapsed);
  };

  const basePadding = level ? level * 18 : 7;
  const collapseButtonWidth = 24;
  const paddingLeft = isBranch || item.icon
    ? basePadding
    : basePadding + (selectable ? collapseButtonWidth : 12);

  const checkState = selectable && selectedIds ? getCheckState(item, selectedIds) : undefined;
  const isActive = !selectable && active === item.id;

  let ariaChecked: boolean | 'mixed' | undefined;
  if (checkState === 'indeterminate') {
    ariaChecked = 'mixed';
  } else if (checkState !== undefined) {
    ariaChecked = checkState === 'checked';
  }

  return (
    <li
      role="treeitem"
      aria-level={level + 1}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      aria-expanded={hasChildren ? !collapsed : undefined}
      aria-selected={selectable ? undefined : isActive}
      aria-checked={ariaChecked}
      aria-disabled={isDisabled || undefined}
      className={classNames('tree-item', {
        'tree-itemActive': isActive,
      })}
    >
      <button
        className="tree-itemButton"
        style={{ paddingLeft: `${paddingLeft}px` }}
        disabled={isDisabled}
        tabIndex={focusedId === item.id ? 0 : -1}
        onFocus={() => onFocusItem(item.id)}
        onClick={() => (selectable ? onItemToggle(item) : onItemClick(item))}
      >
        {isBranch && (
          <span
            // A mouse-only shortcut: aria-expanded carries the state, Left/Right on the row toggle it.
            aria-hidden="true"
            className={classNames('tree-collapseButton', {
              'tree-collapseButtonDisabled': isToggleDisabled,
            })}
            onClick={(ev) => {
              if (isToggleDisabled) return;
              ev.stopPropagation();
              toggleCollapsed();
            }}
          >
            {collapsed ? (
              <ChevronRightIcon className="tree-collapseIcon" />
            ) : (
              <ChevronDownIcon className="tree-collapseIcon" />
            )}
          </span>
        )}
        {!isBranch && item.icon && (
          <span className="tree-itemIcon" aria-hidden="true">{item.icon}</span>
        )}
        {selectable && checkState !== undefined && (
          <Checkbox
            checked={checkState === 'checked'}
            indeterminate={checkState === 'indeterminate'}
            className="tree-checkbox"
            onChange={() => onItemToggle(item)}
          />
        )}
        <span className="tree-itemLabel">{item.label}</span>
      </button>

      {!collapsed && hasChildren && (
        <ul className="tree-children" role="group">
          {item.children!.map((child, index) => (
            <TreeNode
              key={child.id}
              item={child}
              level={level + 1}
              posInSet={index + 1}
              setSize={childrenCount}
              active={active}
              focusedId={focusedId}
              collapsedIds={collapsedIds}
              isCollapseControlled={isCollapseControlled}
              isDisabled={isDisabled}
              selectable={selectable}
              selectedIds={selectedIds}
              onItemClick={onItemClick}
              onItemToggle={onItemToggle}
              onFocusItem={onFocusItem}
              onSetCollapsed={onSetCollapsed}
            />
          ))}
        </ul>
      )}
    </li>
  );
};

export const Tree = ({
  data,
  ariaLabel,
  size = 'default',
  isDisabled,
  onItemClick,
  activeId,
  selectable,
  selectedIds,
  onSelectionChange,
  collapsedIds,
  onCollapseChange,
}: TreeProps) => {
  const [internalActive, setInternalActive] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const [internalCollapsedIds, setInternalCollapsedIds] = useState<Set<string>>(() => new Set());
  const treeRef = useRef<HTMLUListElement>(null);
  const isControlled = activeId !== undefined;
  const active = isControlled ? activeId : internalActive;
  const isCollapseControlled = collapsedIds !== undefined;
  const currentCollapsedIds = isCollapseControlled ? collapsedIds : internalCollapsedIds;

  useEffect(() => {
    if (!selectable && !isControlled && data.length && !internalActive) {
      setInternalActive(data.at(0).id);
    }
  }, [data]);

  const visibleIds = useMemo(
    () => getVisibleIds(data, currentCollapsedIds),
    [data, currentCollapsedIds],
  );
  const rovingId = (focusedId && visibleIds.includes(focusedId) && focusedId)
    || (active && visibleIds.includes(active) && active)
    || data[0]?.id;

  const setItemCollapsed = useCallback(
    (item: TreeItem, collapsed: boolean) => {
      if (isCollapseControlled) {
        onCollapseChange?.(item, collapsed);
        return;
      }
      setInternalCollapsedIds((prev) => {
        if (prev.has(item.id) === collapsed) return prev;
        const next = new Set(prev);
        if (collapsed) {
          next.add(item.id);
        } else {
          next.delete(item.id);
        }
        return next;
      });
      onCollapseChange?.(item, collapsed);
    },
    [isCollapseControlled, onCollapseChange],
  );

  const toggleItem = useCallback(
    (item: TreeItem) => {
      if (!selectedIds || !onSelectionChange) return;
      const next = new Set(selectedIds);
      const leafIds = getAllLeafIds(item);
      const state = getCheckState(item, selectedIds);
      if (state === 'checked') {
        leafIds.forEach((id) => next.delete(id));
      } else {
        leafIds.forEach((id) => next.add(id));
      }
      onSelectionChange(next);
    },
    [selectedIds, onSelectionChange],
  );

  const handleItemClick = (item: TreeItem) => {
    onItemClick?.(item);
    if (!isControlled) {
      setInternalActive(item.id);
    }
  };

  const handleTreeKeyDown = (ev: KeyboardEvent<HTMLUListElement>) => {
    const target = (ev.target as HTMLElement).closest<HTMLButtonElement>('.tree-itemButton');
    if (!target) return;
    const buttons = Array.from(
      treeRef.current?.querySelectorAll<HTMLButtonElement>('.tree-itemButton:not(:disabled)') ?? [],
    );
    const currentIndex = buttons.indexOf(target);
    if (currentIndex === -1) return;

    const treeItem = target.closest('[role="treeitem"]');

    switch (ev.key) {
      case 'ArrowDown':
        ev.preventDefault();
        buttons[Math.min(currentIndex + 1, buttons.length - 1)]?.focus();
        break;
      case 'ArrowUp':
        ev.preventDefault();
        buttons[Math.max(currentIndex - 1, 0)]?.focus();
        break;
      case 'Home':
        ev.preventDefault();
        buttons[0]?.focus();
        break;
      case 'End':
        ev.preventDefault();
        buttons[buttons.length - 1]?.focus();
        break;
      case 'ArrowRight': {
        const isExpanded = treeItem?.getAttribute('aria-expanded') === 'true';
        if (treeItem?.hasAttribute('aria-expanded') && !isExpanded) {
          ev.preventDefault();
          treeItem.querySelector<HTMLElement>('.tree-collapseButton')?.click();
        } else if (isExpanded) {
          ev.preventDefault();
          buttons[currentIndex + 1]?.focus();
        }
        break;
      }
      case 'ArrowLeft': {
        const isExpanded = treeItem?.getAttribute('aria-expanded') === 'true';
        if (isExpanded) {
          ev.preventDefault();
          treeItem!.querySelector<HTMLElement>('.tree-collapseButton')?.click();
        } else {
          const parentItem = treeItem?.parentElement?.closest('[role="treeitem"]');
          const parentButton = parentItem?.querySelector<HTMLButtonElement>('.tree-itemButton');
          if (parentButton) {
            ev.preventDefault();
            parentButton.focus();
          }
        }
        break;
      }
      default:
        break;
    }
  };

  return (
    <ul
      ref={treeRef}
      className={classNames('tree', {
        'tree-m': size === 'default',
        'tree-s': size === 'small',
      })}
      role="tree"
      aria-label={ariaLabel}
      aria-multiselectable={selectable || undefined}
      onKeyDown={handleTreeKeyDown}
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget as Node)) {
          setFocusedId(undefined);
        }
      }}
    >
      {data.map((item, index) => (
        <TreeNode
          key={item.id}
          item={item}
          level={0}
          posInSet={index + 1}
          setSize={data.length}
          active={active}
          focusedId={rovingId}
          collapsedIds={currentCollapsedIds}
          isCollapseControlled={isCollapseControlled}
          isDisabled={isDisabled}
          selectable={selectable}
          selectedIds={selectedIds}
          onItemClick={handleItemClick}
          onItemToggle={toggleItem}
          onFocusItem={setFocusedId}
          onSetCollapsed={setItemCollapsed}
        />
      ))}
    </ul>
  );
};
