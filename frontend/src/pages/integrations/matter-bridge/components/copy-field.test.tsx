// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { CopyField } from './copy-field';

// A value to copy: the value itself and the button beside it both copy it.
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const showField = () => render(
  <CopyField label="matter-bridge.labels.manual-code" text="2333-171-2339" value="23331712339" />,
);

const copyButton = () => screen.getByRole('button', {
  name: 'matter-bridge.buttons.copy: matter-bridge.labels.manual-code',
});

describe('CopyField', () => {
  beforeEach(() => {
    vi.mocked(copyToClipboard).mockClear();
  });

  it.each([
    ['the value itself', () => screen.getByText('2333-171-2339')],
    ['the button beside it', copyButton],
  ])('copies the given value, not the shown text, when %s is clicked', (_what, clicked) => {
    showField();

    fireEvent.click(clicked());
    expect(copyToClipboard).toHaveBeenCalledWith('23331712339');
  });

  it('tells the button and a screen reader "copied" for two seconds', () => {
    vi.useFakeTimers();
    showField();
    expect(copyButton()).toHaveTextContent('matter-bridge.buttons.copy');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    fireEvent.click(copyButton());
    expect(copyButton()).toHaveTextContent('matter-bridge.buttons.copied');
    expect(screen.getByRole('status')).toHaveTextContent('matter-bridge.labels.copied');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(copyButton()).toHaveTextContent(/^matter-bridge\.buttons\.copy$/);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
