// @vitest-environment happy-dom
import type { MatterBridgeAdvice } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { buttonState, useFloatingRoot } from '../test-helpers';
import { FabricAdvice } from './fabric-advice';

// What the bridge advises about a fabric, behind its button: the words and the action are the bridge's.
useFloatingRoot();

describe('FabricAdvice, what the bridge advises about a line of a fabric', () => {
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
    render(<FabricAdvice advice={[RECONNECT]} onAct={vi.fn()} />);
    expect(screen.queryByText('Alice takes new devices only at pairing')).not.toBeInTheDocument();

    openAdvice();

    expect(screen.getByText('Alice takes new devices only at pairing')).toBeInTheDocument();
    expect(screen.queryByText('Алиса берёт новые устройства только при подключении')).not.toBeInTheDocument();
  });

  it('offers the action by its bridge name, hands it over and closes', () => {
    const onAct = vi.fn();
    render(<FabricAdvice advice={[RECONNECT]} onAct={onAct} />);
    openAdvice();

    fireEvent.click(screen.getByRole('button', { name: 'Reconnect' }));

    expect(onAct).toHaveBeenCalledWith(RECONNECT);
    expect(screen.queryByText('Alice takes new devices only at pairing')).not.toBeInTheDocument();
  });

  // A kind of action this page does not know: a newer bridge.
  const FLY = { ...RECONNECT, action: { ...RECONNECT.action, kind: 'fly' } };

  it.each([
    ['an action of a kind the page does not know', FLY, vi.fn()],
    ['nobody to do the action', RECONNECT, undefined],
  ])('says an advice in words alone, with %s', (_what, advice, onAct) => {
    render(<FabricAdvice advice={[advice]} onAct={onAct} />);
    openAdvice();

    expect(screen.getByText('Alice takes new devices only at pairing')).toBeInTheDocument();
    expect(buttonState('Reconnect')).toBe('absent');
  });
});
