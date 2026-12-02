// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import { ConfigFileMenu } from './config-file-menu';

const show = (isClearDisabled: boolean) => {
  const handlers = { onImport: vi.fn(), onExport: vi.fn(), onClear: vi.fn() };
  // Popup рисует меню в портал .floating из разметки приложения.
  document.body.insertAdjacentHTML('beforeend', '<div class="floating"></div>');
  render(<ConfigFileMenu size="default" isExportDisabled={false} isClearDisabled={isClearDisabled} {...handlers} />);
  fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.config-file' }));
  return handlers;
};

describe('ConfigFileMenu', () => {
  it('clears all devices from the last menu item only after the confirmation', async () => {
    const { onImport, onExport, onClear } = show(false);

    fireEvent.click(await screen.findByRole('button', { name: 'configurator.buttons.clear-all' }));
    expect(onClear).not.toHaveBeenCalled();
    expect(screen.getByText('configurator.labels.clear-prompt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.clear-all' }));

    expect([onImport, onExport, onClear].map((fn) => fn.mock.calls.length)).toEqual([0, 0, 1]);
  });

  it('keeps the clear item off while there are no devices', async () => {
    show(true);

    const clear = await screen.findByRole('button', { name: 'configurator.buttons.clear-all' }) as HTMLButtonElement;
    expect(clear.disabled).toBe(true);
  });
});
