// @vitest-environment happy-dom
import type { MatterBridgeAdvice } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { buttonState, useFloatingRoot } from '../../test-helpers';
import { FabricAdvice } from './fabric-advice';

useFloatingRoot();

describe('FabricAdvice', () => {
  const RECONNECT: MatterBridgeAdvice = {
    code: 'reconnect_for_new_devices',
    line: 'parts',
    text: { ru: 'Алиса берёт новые устройства только при подключении', en: 'Alice takes new devices only at pairing' },
    action: {
      kind: 'reconnect',
      label: { ru: 'Переподключить', en: 'Reconnect' },
      confirm: { ru: 'Мост удалит эту фабрику', en: 'The bridge will remove this fabric' },
    },
  };
  const openAdvice = () => fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.advice' }));

  it('keeps its words behind the button, in the page language', () => {
    render(<FabricAdvice advice={[RECONNECT]} onAdviceAction={vi.fn()} />);
    expect(screen.queryByText('Alice takes new devices only at pairing')).not.toBeInTheDocument();

    openAdvice();

    expect(screen.getByText('Alice takes new devices only at pairing')).toBeInTheDocument();
    expect(screen.queryByText('Алиса берёт новые устройства только при подключении')).not.toBeInTheDocument();
  });

  it.each([
    // A kind of action this page does not know: a newer bridge.
    { kind: 'fly', onAdviceAction: vi.fn() },
    // A name every object has: found on the prototype of a plain table.
    { kind: 'constructor', onAdviceAction: vi.fn() },
    { kind: 'reconnect', onAdviceAction: undefined },
  ])('shows an advice with the action $kind in words alone when the page cannot do it', ({ kind, onAdviceAction }) => {
    render(
      <FabricAdvice
        advice={[{ ...RECONNECT, action: { ...RECONNECT.action, kind } }]}
        onAdviceAction={onAdviceAction}
      />,
    );
    openAdvice();

    expect(screen.getByText('Alice takes new devices only at pairing')).toBeInTheDocument();
    expect(buttonState('Reconnect')).toBe('absent');
  });
});
