import { withSelectedValue } from './selected-option';

const topics = [
  {
    label: 'wb-adc',
    options: [{ value: 'wb-adc/A1', label: 'A1 [wb-adc/A1]' }],
  },
];

describe('withSelectedValue', () => {
  test('returns the options as they are for a value listed in a group', () => {
    expect(withSelectedValue(topics, 'wb-adc/A1')).toBe(topics);
  });

  test('adds a value missing from the options as a hidden option labelled by the value', () => {
    expect(withSelectedValue(topics, 'gone/A1')).toEqual([
      ...topics,
      { value: 'gone/A1', label: 'gone/A1', hidden: true },
    ]);
  });

  test.each(['', null, undefined])('returns the options as they are for the empty value %j', (value) => {
    expect(withSelectedValue(topics, value)).toBe(topics);
  });
});
