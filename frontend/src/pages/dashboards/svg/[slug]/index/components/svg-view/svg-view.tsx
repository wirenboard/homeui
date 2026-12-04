import DOMPurify from 'dompurify';
import { get, reaction } from 'mobx';
import { useRef, useLayoutEffect } from 'react';
import { compileExpression } from '@/utils/safe-expression';
import type { SvgViewProps, ParamProps } from './types';

const getSvgElement = (svg: Element, id: string) => {
  return svg.querySelector(`[id="${id}"]`) || svg.querySelector(`[data-svg-param-id="${id}"]`);
};

const setReadHandler = (element, param: ParamProps, values) => {
  const el = element.querySelector('tspan') || element;
  let fn;
  try {
    fn = compileExpression(param.value);
  } catch (e) {
    // Syntax error in rule
  }
  const apply = (value) => {
    if (fn) {
      try {
        el.textContent = fn(value);
      } catch (e) {
        // Exception in rule
      }
    }
  };
  apply(get(values, param.channel));
  return reaction(() => get(values, param.channel), apply);
};

const setStyleHandler = (element, param: ParamProps, values) => {
  let fn;
  try {
    fn = compileExpression(param.value);
  } catch (e) {
    // Syntax error in rule
  }
  const oldStyle = element.style.cssText;
  const apply = (value) => {
    if (fn) {
      try {
        element.style.cssText = oldStyle + fn(value);
      } catch (e) {
        // Exception in rule
      }
    }
  };
  apply(get(values, param.channel));
  return reaction(() => get(values, param.channel), apply);
};

const setVisibleHandler = (element, param: ParamProps, values) => {
  let fn;
  try {
    fn = compileExpression(`val${param.condition}${param.value}`);
  } catch (e) {
    // Syntax error in rule
  }
  const apply = (value) => {
    if (fn) {
      try {
        element.style.display = fn(value) ? '' : 'none';
      } catch (e) {
        // Exception in rule
      }
    }
  };
  apply(get(values, param.channel));
  return reaction(() => get(values, param.channel), apply);
};

const setClickHandler = (element, onClick) => {
  element.classList.add('switch');
  element.addEventListener('click', onClick);
  return () => {
    element.removeEventListener('click', onClick);
  };
};

const setLongPressHandler = (element, onLongPress) => {
  let timerId = null;
  const onDown = (ev) => {
    ev.stopPropagation();
    timerId = setTimeout(onLongPress, 500);
    element.setPointerCapture(ev.pointerId);
  };

  const onCancel = (ev) => {
    clearTimeout(timerId);
    element.releasePointerCapture(ev.pointerId);
  };

  const dummyHandler = (ev) => {
    ev.preventDefault();
  };

  element.classList.add('switch');
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointerup', onCancel);
  element.addEventListener('contextmenu', dummyHandler);
  return () => {
    element.removeEventListener('pointerdown', onDown);
    element.removeEventListener('pointerup', onCancel);
    element.removeEventListener('contextmenu', dummyHandler);
  };
};

export const SvgView = ({
  svg,
  params,
  id,
  currentDashboard,
  values,
  className,
  confirmHandler,
  onSwitchValue,
  onMoveToDashboard,
}: SvgViewProps) => {
  const svgWrapperRef = useRef(null);

  useLayoutEffect(() => {
    svgWrapperRef.current.innerHTML = DOMPurify.sanitize(svg ?? '', {
      USE_PROFILES: { svg: true },
      SANITIZE_DOM: false,
      ADD_TAGS: ['use'],
    });
    return () => {
      if (svgWrapperRef.current) {
        svgWrapperRef.current.innerHTML = '';
      }
    };
  }, [svg]);

  useLayoutEffect(() => {
    if (id !== currentDashboard) {
      return;
    }

    let disposers = [];

    params.forEach((param) => {
      let el = getSvgElement(svgWrapperRef.current, param.id);
      if (el) {
        if (param?.read?.enable) {
          disposers.push(setReadHandler(el, param.read, values));
        }
        if (param?.style?.enable) {
          disposers.push(setStyleHandler(el, param.style, values));
        }
        if (param?.visible?.enable) {
          disposers.push(setVisibleHandler(el, param.visible, values));
        }
        if (param?.write?.enable) {
          disposers.push(
            setClickHandler(el, async () => {
              if (!param?.write?.check || await confirmHandler()) {
                onSwitchValue(param.write.channel, param.write.value);
              }
            }),
          );
        } else if (param?.click?.enable) {
          disposers.push(setClickHandler(el, () => onMoveToDashboard(param.click.dashboard)));
        }
        if (param['long-press']?.enable) {
          disposers.push(
            setLongPressHandler(el, () => onMoveToDashboard(param['long-press'].dashboard)),
          );
        } else if (param['long-press-write']?.enable) {
          disposers.push(
            setLongPressHandler(el, async () => {
              if (!param['long-press-write']?.check || await confirmHandler()) {
                onSwitchValue(param['long-press-write'].channel, param['long-press-write'].value);
              }
            }),
          );
        }
      }
    });

    return () => {
      disposers.forEach((disposer) => disposer());
      disposers = null;
    };
  }, [svg, id, currentDashboard, values]);

  return <div className={className} ref={svgWrapperRef}></div>;
};
