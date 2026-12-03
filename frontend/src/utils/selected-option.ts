import type { Option } from '@/components/dropdown';

// A saved value whose option is gone, such as a channel of a device missing from MQTT, still shows in the field
export const withSelectedValue = <T>(options: Option<T>[], value: T): Option<T>[] => {
  if (value === undefined || value === null || value === '') {
    return options;
  }
  return options.some((option) => (option.options || [option]).some((item) => item.value === value))
    ? options
    : [...options, { label: String(value), value, hidden: true }];
};
