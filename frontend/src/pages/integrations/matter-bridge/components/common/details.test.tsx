// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@/test/render';
import { Details, Section } from './details';

vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

describe('Details', () => {
  it('shows "copied" on the copy button and to a screen reader', () => {
    render(
      <Details copyTitle="Kitchen socket">
        <Section title="Pairing">text</Section>
      </Details>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }))
      .toHaveAttribute('title', 'matter-bridge.buttons.copied');
    expect(screen.getByRole('status')).toHaveTextContent('matter-bridge.labels.copied');
  });
});
