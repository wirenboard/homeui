// @vitest-environment happy-dom
import { render, waitFor } from '@testing-library/react';
import { JsonEditor } from './json-editor';

vi.mock('@/i18n/config', () => ({ default: { language: 'en' } }));

const schema = {
  type: 'object',
  properties: {
    channel: { type: 'string', title: 'Control', format: 'wb-autocomplete' },
  },
};

const data = { channel: 'wb-adc/A1' };

const cells = [{ label: 'wb-adc', options: [{ value: 'wb-adc/A1', label: 'A1 [wb-adc/A1]' }] }];

describe('JsonEditor', () => {
  test('a channel field shows the label of a channel that comes after the editor is built', async () => {
    const onChange = vi.fn();
    const { container, rerender, unmount } = render(
      <JsonEditor schema={schema} data={data} cells={[]} onChange={onChange} />,
    );
    const field = await waitFor(() => {
      const el = container.querySelector('[data-schemapath="root.channel"]');
      expect(el.textContent).toContain('wb-adc/A1');
      return el;
    });
    expect(field.textContent).not.toContain('A1 [wb-adc/A1]');

    rerender(<JsonEditor schema={schema} data={data} cells={cells} onChange={onChange} />);

    await waitFor(() => {
      expect(field.textContent).toContain('A1 [wb-adc/A1]');
    });
    unmount();
  });
});
