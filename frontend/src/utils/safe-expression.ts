import jsep from 'jsep';

// Plain object literals inherit Object.prototype, so a bracket lookup for a key like
// "constructor" or "toString" would resolve to the inherited member instead of `undefined` -
// defeating the whitelist. Every lookup below by an attacker-controlled name goes through this.
const getOwn = <T>(map: Record<string, T>, key: string): T | undefined => (
  Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined
);

type AllowedFunction = (...args: unknown[]) => unknown;

// Flat names instead of `Math.round`-style member access: MemberExpression nodes are never
// evaluated (see evaluateNode), so this is the only way to expose them to expressions.
const ALLOWED_FUNCTIONS: Record<string, AllowedFunction> = {
  Number,
  String,
  Boolean,
  isNaN,
  isFinite,
  parseInt: (value: unknown, radix?: unknown) => parseInt(String(value), radix as number),
  parseFloat: (value: unknown) => parseFloat(String(value)),
  toFixed: (value: unknown, digits?: unknown) => Number(value).toFixed(digits as number),
  abs: Math.abs,
  ceil: Math.ceil,
  floor: Math.floor,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
  sqrt: Math.sqrt,
};

type AllowedMethod = (target: unknown, ...args: unknown[]) => unknown;

// `val.toFixed(2)`-style dot-call: the property name is checked against this static whitelist
// and dispatched to our own implementation below - never `target[name](...)` - so the method
// name can't reach `constructor` or anything else actually present on the runtime value.
const ALLOWED_METHODS: Record<string, AllowedMethod> = {
  toFixed: (target, digits) => Number(target).toFixed(digits as number),
  toPrecision: (target, precision) => Number(target).toPrecision(precision as number),
  toString: (target, radix) => (typeof target === 'number' ? target.toString(radix as number) : String(target)),
  toUpperCase: (target) => String(target).toUpperCase(),
  toLowerCase: (target) => String(target).toLowerCase(),
  trim: (target) => String(target).trim(),
  padStart: (target, length, pad) => String(target).padStart(length as number, pad as string),
  padEnd: (target, length, pad) => String(target).padEnd(length as number, pad as string),
};

const BINARY_OPERATORS: Record<string, (left: any, right: any) => unknown> = {
  '+': (l, r) => l + r,
  '-': (l, r) => l - r,
  '*': (l, r) => l * r,
  '/': (l, r) => l / r,
  '%': (l, r) => l % r,
  // eslint-disable-next-line eqeqeq -- mirrors the `==` operator a dashboard expression can use
  '==': (l, r) => l == r,
  '!=': (l, r) => l != r, // eslint-disable-line eqeqeq
  '===': (l, r) => l === r,
  '!==': (l, r) => l !== r,
  '<': (l, r) => l < r,
  '>': (l, r) => l > r,
  '<=': (l, r) => l <= r,
  '>=': (l, r) => l >= r,
  '&': (l, r) => l & r,
  '|': (l, r) => l | r,
  '^': (l, r) => l ^ r,
  '<<': (l, r) => l << r,
  '>>': (l, r) => l >> r,
  '>>>': (l, r) => l >>> r,
};

const UNARY_OPERATORS: Record<string, (value: any) => unknown> = {
  '!': (v) => !v,
  '-': (v) => -v,
  '+': (v) => +v,
  '~': (v) => ~v,
};

// jsep represents `&&`/`||`/`??` as BinaryExpression nodes (no separate LogicalExpression),
// and they need to short-circuit like the native operators instead of going through
// BINARY_OPERATORS, which always evaluates both sides.
const LOGICAL_OPERATORS: Record<string, (left: jsep.Expression, right: jsep.Expression, val: unknown) => unknown> = {
  '&&': (left, right, val) => evaluateNode(left, val) && evaluateNode(right, val),
  '||': (left, right, val) => evaluateNode(left, val) || evaluateNode(right, val),
  '??': (left, right, val) => evaluateNode(left, val) ?? evaluateNode(right, val),
};

// Walks a jsep AST by hand instead of using `new Function`/`eval`. There is no case for
// MemberExpression itself - only for a CallExpression whose callee is one (the
// `val.toFixed(2)` idiom, handled in the CallExpression case below via ALLOWED_METHODS) - so
// `val.constructor`, `val["constructor"]`, `this` and similar property reads can never execute;
// they fall through to the default branch and throw.
function evaluateNode(node: jsep.Expression, val: unknown): unknown {
  switch (node.type) {
    case 'Literal':
      return (node as jsep.Literal).value;

    case 'Identifier': {
      const { name } = node as jsep.Identifier;
      if (name === 'val') {
        return val;
      }
      throw new Error(`Unknown identifier: ${name}`);
    }

    case 'UnaryExpression': {
      const { operator, argument } = node as jsep.UnaryExpression;
      const operation = getOwn(UNARY_OPERATORS, operator);
      if (!operation) {
        throw new Error(`Unsupported unary operator: ${operator}`);
      }
      return operation(evaluateNode(argument, val));
    }

    case 'BinaryExpression': {
      const { operator, left, right } = node as jsep.BinaryExpression;
      const logicalOperation = getOwn(LOGICAL_OPERATORS, operator);
      if (logicalOperation) {
        return logicalOperation(left, right, val);
      }
      const operation = getOwn(BINARY_OPERATORS, operator);
      if (!operation) {
        throw new Error(`Unsupported operator: ${operator}`);
      }
      return operation(evaluateNode(left, val), evaluateNode(right, val));
    }

    case 'ConditionalExpression': {
      const { test, consequent, alternate } = node as jsep.ConditionalExpression;
      return evaluateNode(test, val) ? evaluateNode(consequent, val) : evaluateNode(alternate, val);
    }

    case 'CallExpression': {
      const { callee, arguments: args } = node as jsep.CallExpression;
      const evaluatedArgs = args.map((arg) => evaluateNode(arg, val));

      if (callee.type === 'Identifier') {
        const name = (callee as jsep.Identifier).name;
        const fn = getOwn(ALLOWED_FUNCTIONS, name);
        if (!fn) {
          throw new Error(`Function is not allowed: ${name}`);
        }
        return fn(...evaluatedArgs);
      }

      if (callee.type === 'MemberExpression') {
        const member = callee as jsep.MemberExpression;
        if (member.computed || member.property.type !== 'Identifier') {
          throw new Error('Only dot-notation calls to whitelisted methods are allowed');
        }
        const methodName = (member.property as jsep.Identifier).name;
        const method = getOwn(ALLOWED_METHODS, methodName);
        if (!method) {
          throw new Error(`Method is not allowed: ${methodName}`);
        }
        return method(evaluateNode(member.object, val), ...evaluatedArgs);
      }

      throw new Error('Only calls to whitelisted functions are allowed');
    }

    default:
      throw new Error(`Unsupported expression: ${node.type}`);
  }
}

/**
 * Compiles a user-authored dashboard expression (e.g. `(val > 0) ? 'On' : 'Off'`) into a
 * function of `val`, in place of `new Function('val', 'return ' + expression)`. Parses with
 * jsep and evaluates the AST itself, so only literals, `val`, binary/logical/unary/ternary
 * operators and whitelisted function calls can ever run.
 */
export const compileExpression = (expression: string): ((val: unknown) => unknown) => {
  const ast = jsep(expression);
  if (ast.type === 'Compound') {
    throw new Error('Multiple expressions are not allowed');
  }
  return (val: unknown) => evaluateNode(ast, val);
};

export const isValidExpression = (expression: string): boolean => {
  try {
    compileExpression(expression)(0);
    return true;
  } catch {
    return false;
  }
};
