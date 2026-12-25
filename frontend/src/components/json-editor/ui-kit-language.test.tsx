// @vitest-environment happy-dom
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { UiKitProvider } from '@wirenboard/ui-kit';
import { JsonEditor } from './json-editor';

vi.mock('@/i18n/config', () => ({ default: { language: 'ru' } }));

const schema = {
  type: 'object',
  properties: {
    channel: { type: 'string', title: 'Channel', format: 'wb-autocomplete' },
    mode: { type: 'string', title: 'Mode', format: 'edWb', options: { enum_values: [] } },
  },
};

describe('JsonEditor inside UiKitProvider', () => {
  // The dropdowns live in React roots of their own, where the context of the provider is not inherited.
  test.each(['channel', 'mode'])('the dropdown of the "%s" field speaks the language of the app', async (name) => {
    const { container, unmount } = render(
      <UiKitProvider locale="ru">
        <JsonEditor schema={schema} data={{ channel: '', mode: '' }} cells={[]} onChange={vi.fn()} />
      </UiKitProvider>,
    );
    const input = await waitFor(() => {
      const el = container.querySelector(`[data-schemapath="root.${name}"] input[role="combobox"]`);
      expect(el).not.toBeNull();
      return el;
    });

    act(() => {
      fireEvent.focus(input);
      fireEvent.keyDown(input, { key: 'ArrowDown', code: 'ArrowDown' });
    });

    await waitFor(() => expect(document.body.textContent).toContain('Ничего не найдено'));
    unmount();
  });
});
