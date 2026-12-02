// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import { AddMenu } from './add-menu';

vi.mock('@/components/dropdown', () => import('@/test/mocks/dropdown'));

describe('AddMenu', () => {
  it('adds a device by type or from the controller devices by the menu item', () => {
    const onAddEmpty = vi.fn();
    const onAddFromController = vi.fn();
    render(<AddMenu size="default" onAddEmpty={onAddEmpty} onAddFromController={onAddFromController} />);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.add-empty' }));
    expect([onAddEmpty, onAddFromController].map((fn) => fn.mock.calls.length)).toEqual([1, 0]);

    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.add-from-controller' }));
    expect([onAddEmpty, onAddFromController].map((fn) => fn.mock.calls.length)).toEqual([1, 1]);
  });
});
