// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react';
import { WidgetEdit } from './widget-edit';

vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  Dropdown: ({ options, onChange }: any) => (
    <div>
      {options.flatMap((item: any) => item.options ?? [item]).map((option: any) => (
        <button key={option.value} onClick={() => onChange(option)}>{option.label} {option.tag}</button>
      ))}
    </div>
  ),
}));
vi.mock('react-sortablejs', () => ({
  ReactSortable: ({ children }: any) => <div>{children}</div>,
}));

const cells = new Map([
  ['errors/leak', { id: 'errors/leak', name: 'Leak', type: 'alarm', extra: {} }],
]);
const devices = new Map([['errors', { id: 'errors', name: 'Errors' }]]) as any;
const topics = [{
  label: 'Errors',
  options: [
    { value: 'errors', label: 'Errors' },
    { value: 'errors/leak', label: 'Leak [errors/leak]' },
  ],
}];
const addDeviceLabel = 'Errors widget.buttons.add-whole-device';

function renderEditor(widgetCells: any[] = []) {
  const onSave = vi.fn();
  render(
    <WidgetEdit
      widget={{ id: 'w1', name: 'Alarms', description: '', compact: false, cells: widgetCells } as any}
      cells={cells}
      devices={devices}
      topics={topics}
      isOpened
      onSave={onSave}
      onClose={vi.fn()}
    />,
  );
  return onSave;
}

describe('WidgetEdit with a whole device', () => {
  test('adds the device as a single entry and stops offering it', () => {
    const onSave = renderEditor();

    fireEvent.click(screen.getByText(addDeviceLabel));

    expect(screen.queryByText(addDeviceLabel)).toBeNull();
    expect(screen.getByText('widget.labels.whole-device: Errors')).toBeDefined();

    fireEvent.click(screen.getByText('widget.buttons.save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      cells: [{ id: 'errors', name: 'Errors', type: 'device', extra: {} }],
    }));
  });

  test('still offers a control of the added device, so it can be set up on its own', () => {
    const onSave = renderEditor([{ id: 'errors', name: 'Errors', type: 'device', extra: {} }]);

    fireEvent.click(screen.getByText('Leak [errors/leak]'));
    fireEvent.click(screen.getByText('widget.buttons.save'));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      cells: [
        { id: 'errors', name: 'Errors', type: 'device', extra: {} },
        { id: 'errors/leak', name: 'Leak', type: 'alarm', extra: {} },
      ],
    }));
  });

  test('shows the saved name of a device that is not available', () => {
    renderEditor([{ id: 'gone', name: 'Old device', type: 'device', extra: {} }]);

    expect(screen.getByText('widget.labels.whole-device: Old device')).toBeDefined();
  });
});
