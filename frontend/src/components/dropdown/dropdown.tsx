import classNames from 'classnames';
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import Select, { components, createFilter, type SelectInstance } from 'react-select';
import PlusIcon from '@/assets/icons/plus.svg';
import { Icon, IconSize } from '@/components/icon';
import type { DropdownProps, Option } from './types';
import './styles.css';

const LazyCreatableSelect = lazy(() => import('react-select/creatable'));

const defaultFilterOption = createFilter();

const DropdownIndicator = (props: any, isButton: boolean) => (
  <components.DropdownIndicator {...props}>
    {isButton ? <Icon icon={PlusIcon} size={IconSize.Small} /> : <components.DownChevron size={18} />}
  </components.DropdownIndicator>
);

const getClassNames = (className: string, size: DropdownProps['size']) => classNames(className, {
  'dropdown-m': size === 'default',
  'dropdown-s': size === 'small',
});

const Placeholder = (props: any) => (
  <components.Placeholder {...props} innerProps={{ ...props.innerProps, 'aria-hidden': true }}>
    {props.selectProps?.placeholder}
  </components.Placeholder>
);

const Menu = (props: any, menuMaxWidth: DropdownProps['menuMaxWidth']) => (
  <components.Menu
    {...props}
    className={classNames(props.className, { 'dropdown-menuWiderThanControl': menuMaxWidth !== undefined })}
  />
);

const DRAG_THRESHOLD_PX = 3;
const MENU_WINDOW_MARGIN_PX = 8;

const SelectRefContext = createContext<RefObject<SelectInstance> | null>(null);

const SingleValue = (props: any) => {
  const selectRef = useContext(SelectRefContext);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const handleMouseDown = (ev: MouseEvent) => {
    if (ev.button !== 0) return;
    ev.stopPropagation();
    dragStart.current = { x: ev.clientX, y: ev.clientY };
  };

  const handleMouseUp = (ev: MouseEvent) => {
    const start = dragStart.current;
    dragStart.current = null;
    if (!start) return;
    const moved =
      Math.abs(ev.clientX - start.x) > DRAG_THRESHOLD_PX ||
      Math.abs(ev.clientY - start.y) > DRAG_THRESHOLD_PX;
    if (moved) return;
    const select = selectRef?.current;
    if (!select) return;
    if (props.selectProps.menuIsOpen) {
      select.onMenuClose();
    } else {
      select.openMenu('first');
      select.focus();
    }
  };

  // SingleValue and InputContainer share a grid cell; lift SingleValue above it
  // while menu is closed so clicks land here, drop back when menu opens so input stays clickable.
  const liftStyle: CSSProperties | undefined = props.selectProps?.menuIsOpen
    ? undefined
    : { position: 'relative', zIndex: 1 };

  return (
    <components.SingleValue
      {...props}
      innerProps={{
        ...props.innerProps,
        'aria-hidden': true,
        onMouseDown: handleMouseDown,
        onMouseUp: handleMouseUp,
        style: { ...(props.innerProps?.style ?? {}), ...(liftStyle ?? {}) },
      }}
    >
      {props.children}
    </components.SingleValue>
  );
};

const MenuPortal = (props: any, size: DropdownProps['size']) => (
  <components.MenuPortal{...props} className={getClassNames(props.className, size)} />
);

export const Dropdown = ({
  id,
  options,
  className,
  value,
  placeholder,
  size = 'default',
  ariaLabel,
  multiselect,
  isDisabled,
  isLoading,
  isInvalid,
  isClearable = false,
  isSearchable = false,
  noOptionsMessage,
  isButton,
  isCreatable,
  createOptionPosition,
  isValidNewOption,
  formatCreateLabel,
  minWidth = '150px',
  menuPortal = true,
  menuMaxWidth,
  captureMenuScroll,
  onChange,
}: DropdownProps) => {
  const { t } = useTranslation();
  const select = useRef<SelectInstance>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const inputId = id ?? useId();

  const handleChange = (option) => {
    if (isButton && option) {
      setTimeout(() => {
        select.current?.clearValue();
      });
    }
    onChange(option);
  };

  const handleKeyDown = (ev) => {
    if (ev.key === 'Enter' && !isMenuOpen) {
      ev.preventDefault();
      select.current.openMenu('first');
    }
    if (ev.key === 'Escape' && isMenuOpen) {
      ev.stopPropagation();
    }
  };

  const findOption = (options: Option<unknown>[], value: unknown) => {
    let res;
    options.find((option) => {
      if (option?.options) {
        res = option.options.find((option) => option.value === value);
        return !!res;
      }
      if (option.value === value) {
        res = option;
        return true;
      }
      return false;
    });
    return res;
  };

  const resolveValue = () => {
    if (multiselect) {
      if (value === undefined) {
        return undefined;
      }
      const values = Array.isArray(value) ? value : [value];
      // a creatable dropdown takes arbitrary values, so one missing from options must still show
      if (isCreatable) {
        return values
          .filter((item) => item !== undefined && item !== null && item !== '')
          .map((item) => findOption(options, item) ?? { value: item, label: String(item) });
      }
      return values.map((item) => findOption(options, item)).filter(Boolean);
    }
    if (isCreatable && value !== undefined && value !== null && value !== '') {
      return findOption(options, value) ?? { value, label: String(value) };
    }
    return findOption(options, value) ?? null;
  };

  const selectProps = {
    ref: select,
    inputId,
    className: classNames(getClassNames(className, size), {
      'dropdown-button': isButton,
      'dropdown-invalid': isInvalid,
      'dropdown-m': size === 'default',
      'dropdown-s': size === 'small',
    }),
    classNamePrefix: 'dropdown' as const,
    options,
    // A hidden option still gives a selected value its label, but the menu and search never offer it
    filterOption: (option: any, inputValue: string) => !option.data?.hidden && defaultFilterOption(option, inputValue),
    value: resolveValue(),
    placeholder: placeholder || '',
    isDisabled,
    isSearchable,
    isLoading,
    isClearable,
    isMulti: multiselect,
    menuPortalTarget: menuPortal ? document.body : undefined,
    menuPlacement: 'auto' as const,
    maxMenuHeight: 240,
    captureMenuScroll,
    menuPosition: menuPortal ? ('fixed' as const) : ('absolute' as const),
    components: {
      MenuPortal: (props: any) => MenuPortal({ ...props, className }, size),
      Menu: (props: any) => Menu(props, menuMaxWidth),
      DropdownIndicator: (props: any) => DropdownIndicator(props, isButton),
      Placeholder: (props: any) => Placeholder(props),
      SingleValue: (props: any) => SingleValue(props),
    },
    'aria-label': ariaLabel || placeholder,
    styles: {
      control: (baseStyles: any) => ({
        ...baseStyles,
        minWidth,
      }),
      // Lets menus wider than the control limit themselves to the space left up to the window edge
      menuPortal: (baseStyles: any, { rect }: any) => {
        const availableWidth = document.documentElement.clientWidth - rect.left - MENU_WINDOW_MARGIN_PX;
        return { ...baseStyles, '--dropdown-menu-available-width': `${availableWidth}px` };
      },
      menu: (baseStyles: any) => (
        typeof menuMaxWidth === 'number'
          ? { ...baseStyles, '--dropdown-menu-max-width': `${menuMaxWidth}px` }
          : baseStyles
      ),
    },
    formatOptionLabel: (data: any) => {
      if (!data?.tag) {
        return data.label;
      }
      return (
        <span className="dropdown-option-with-tag">
          <span>{data.label}</span>
          <span className="dropdown-option-tag">{data.tag}</span>
        </span>
      );
    },
    tabSelectsValue: false,
    noOptionsMessage: () => noOptionsMessage || t('common.labels.empty-search'),
    unstyled: true,
    onMenuOpen: () => {
      setIsMenuOpen(true);
      requestAnimationFrame(() => {
        const inst = select.current as any;
        if (inst) {
          inst.scrollToFocusedOptionOnUpdate = false;
        }
        const menuList = (select.current as SelectInstance)?.menuListRef;
        if (!menuList) return;
        const selected = menuList.querySelector('[aria-selected="true"]');
        if (!selected) return;
        const listRect = menuList.getBoundingClientRect();
        const itemRect = selected.getBoundingClientRect();
        const offsetTop = itemRect.top - listRect.top + menuList.scrollTop;
        menuList.scrollTop = Math.max(0, offsetTop - (listRect.height - itemRect.height) / 2);
      });
    },
    onMenuClose: () => setIsMenuOpen(false),
    onKeyDown: handleKeyDown,
    onChange: handleChange,
    ...(isCreatable && {
      formatCreateLabel: formatCreateLabel ?? ((inputValue: string) => `${t('common.buttons.add')} "${inputValue}"`),
      createOptionPosition,
      isValidNewOption,
    }),
  };

  return (
    <SelectRefContext.Provider value={select}>
      <div style={{ display: 'contents' }} onTouchEndCapture={(ev) => ev.stopPropagation()}>
        {isCreatable ? (
          <Suspense fallback={null}>
            <LazyCreatableSelect {...selectProps} />
          </Suspense>
        ) : (
          <Select {...selectProps} />
        )}
      </div>
    </SelectRefContext.Provider>
  );
};
