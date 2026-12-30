// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { WidgetAdd } from './widget-add';

vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  ...await import('@/test/mocks/tooltip'),
}));
vi.mock('@/components/cell', () => ({
  Cell: ({ cell }: any) => <div data-testid="cell">{cell.id}</div>,
}));
vi.mock('../widget-delete', () => ({ WidgetDelete: () => null }));
vi.mock('../widget-edit', () => ({ WidgetEdit: () => null }));
vi.mock('@/stores/dashboards', () => ({ Widget: class {} }));

test('WidgetAdd previews the controls of a whole device', () => {
  const leak = { id: 'errors/leak', name: 'Leak', type: 'alarm' };
  render(
    <WidgetAdd
      widgets={new Map([['w1', {
        id: 'w1', name: 'Alarms', description: '', compact: false,
        cells: [{ id: 'errors', name: 'Errors', type: 'device', extra: {} }],
      }]]) as any}
      dashboard={{ id: 'dash', hasWidget: () => false } as any}
      cells={new Map([[leak.id, leak]]) as any}
      devices={new Map([['errors', { id: 'errors', name: 'Errors', visibleCells: [leak] }]]) as any}
      topics={[]}
      isOpened
      onClose={vi.fn()}
    />,
  );

  expect(screen.getByTestId('cell').textContent).toBe('errors/leak');
  expect(screen.queryByText('Errors')).toBeNull();
});
