import { compileExpression, isValidExpression } from './safe-expression';

describe('compileExpression', () => {
  test('evaluates a literal', () => {
    expect(compileExpression('42')(null)).toBe(42);
  });

  test('resolves the val identifier to the passed value', () => {
    expect(compileExpression('val')(5)).toBe(5);
  });

  test('evaluates binary arithmetic operators', () => {
    expect(compileExpression('val + 1')(5)).toBe(6);
    expect(compileExpression('val * 2')(5)).toBe(10);
  });

  test('evaluates comparison operators', () => {
    expect(compileExpression('val > 0')(5)).toBe(true);
    expect(compileExpression('val == 1')(1)).toBe(true);
  });

  test('short-circuits logical operators like the native ones', () => {
    expect(compileExpression('val && 1')(0)).toBe(0);
    expect(compileExpression('val || 2')(0)).toBe(2);
  });

  test('evaluates unary operators', () => {
    expect(compileExpression('!val')(0)).toBe(true);
    expect(compileExpression('-val')(5)).toBe(-5);
  });

  test('evaluates the ternary operator', () => {
    const fn = compileExpression('(val) ? \'On\' : \'Off\'');
    expect(fn(1)).toBe('On');
    expect(fn(0)).toBe('Off');
  });

  test('evaluates a whitelisted function call', () => {
    expect(compileExpression('round(val)')(4.6)).toBe(5);
  });

  test('evaluates a whitelisted dot-call like a stored dashboard expression', () => {
    expect(compileExpression('val.toFixed(2) + " V"')(3.14159)).toBe('3.14 V');
    expect(compileExpression('\'A1: \' + val.toFixed(2) + \' V\'')(0)).toBe('A1: 0.00 V');
    expect(compileExpression('val.toUpperCase()')('on')).toBe('ON');
  });

  test('throws on a computed or non-whitelisted dot-call', () => {
    expect(() => compileExpression('val["toFixed"](2)')(1)).toThrow();
    expect(() => compileExpression('val.constructor(2)')(1)).toThrow();
  });

  test('matches the stored visibility-condition expression format', () => {
    expect(compileExpression('val==1')(1)).toBe(true);
    expect(compileExpression('val==1')(0)).toBe(false);
  });

  test('throws for multiple top-level expressions', () => {
    expect(() => compileExpression('val; alert(1)')).toThrow();
  });

  test('throws when calling the compiled function on property access', () => {
    expect(() => compileExpression('val.constructor')(null)).toThrow();
    expect(() => compileExpression('val["constructor"]')(null)).toThrow();
  });

  test('throws on this', () => {
    expect(() => compileExpression('this')(null)).toThrow();
  });

  test('throws on a non-whitelisted function call', () => {
    expect(() => compileExpression('alert(1)')(null)).toThrow();
  });

  test('throws on a member-expression call like Math.round', () => {
    expect(() => compileExpression('Math.round(val)')(4.6)).toThrow();
  });

  test('throws on invalid syntax', () => {
    expect(() => compileExpression('{{{invalid')).toThrow();
  });
});

describe('isValidExpression', () => {
  test('returns true for supported expressions', () => {
    expect(isValidExpression('val')).toBe(true);
    expect(isValidExpression('(val > 0) ? \'On\' : \'Off\'')).toBe(true);
    expect(isValidExpression('1')).toBe(true);
  });

  test('returns false for unsupported or invalid expressions', () => {
    expect(isValidExpression('val.constructor')).toBe(false);
    expect(isValidExpression('this')).toBe(false);
    expect(isValidExpression('{{{invalid')).toBe(false);
  });
});
