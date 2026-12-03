import { withSelectedValue } from './selected-option';

const topics = [
  {
    label: 'wb-adc',
    options: [{ value: 'wb-adc/A1', label: 'A1 [wb-adc/A1]' }],
  },
];

describe('withSelectedValue', () => {
  test('a value listed in a group leaves the options as they are', () => {
    expect(withSelectedValue(topics, 'wb-adc/A1')).toBe(topics);
  });

  test('a value missing from the options is added as a hidden option labelled by the value', () => {
    expect(withSelectedValue(topics, 'gone/A1')).toEqual([
      ...topics,
      { value: 'gone/A1', label: 'gone/A1', hidden: true },
    ]);
  });

  test.each([[''], [null], [undefined]])('an empty value %s adds nothing', (value) => {
    expect(withSelectedValue(topics, value)).toBe(topics);
  });
});
