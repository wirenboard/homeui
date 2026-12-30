// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react';
import { WidgetEdit } from './widget-edit';

vi.mock('react-sortablejs', () => ({
  ReactSortable: ({ children }: any) => <div>{children}</div>,
}));

test('the whole-device option has the ui-kit markup that styles.css turns into the group heading', () => {
  render(
    <WidgetEdit
      widget={{ id: 'w1', name: 'Alarms', description: '', compact: false, cells: [] } as any}
      cells={new Map()}
      devices={new Map([['errors', { id: 'errors', name: 'Errors' }]]) as any}
      topics={[{
        label: 'Errors',
        options: [{ value: 'errors', label: 'Errors' }, { value: 'errors/leak', label: 'Leak' }],
      }]}
      isOpened
      onSave={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  const input = screen.getByRole('combobox');
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: 'ArrowDown' });

  const heading = document.querySelector('.widgetEdit-dropdown .dropdown__group .dropdown__group-heading');
  const [device, control] = heading.nextElementSibling.querySelectorAll('.dropdown__option');
  expect(device.querySelector('.dropdown-option-with-tag > :first-child').textContent).toBe('Errors');
  expect(device.textContent).toContain('widget.buttons.add-whole-device');
  expect(control.querySelector('.dropdown-option-with-tag')).toBeNull();
});
