// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import { DiscardButton } from './discard-button';

vi.mock('@wirenboard/ui-kit', async (importOriginal) => ({
  ...await importOriginal<object>(),
  Confirm: ({ isOpened, children, confirmCallback, closeCallback }: any) => (isOpened ? (
    <div role="dialog">
      {children}
      <button type="button" onClick={closeCallback}>keep</button>
      <button type="button" onClick={confirmCallback}>discard</button>
    </div>
  ) : null),
}));

describe('DiscardButton', () => {
  it('discards the changes only after the confirmation and keeps them when it is declined', () => {
    const onDiscard = vi.fn();
    render(<DiscardButton size="default" onDiscard={onDiscard} />);
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'configurator.buttons.discard' }));

    open();
    expect(screen.getByText('configurator.labels.discard-prompt')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'keep' }));
    expect(onDiscard).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();

    open();
    fireEvent.click(screen.getByRole('button', { name: 'discard' }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });
});
