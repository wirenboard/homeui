// @vitest-environment happy-dom
import type { MatterBridgeSettingLock } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { useFloatingRoot } from '../../test-helpers';
import { ExportFormChoice } from './export-form-choice';
import type { ExportFormChoiceProps } from './types';

useFloatingRoot();

const showChoice = (over: Partial<ExportFormChoiceProps> = {}) => render(
  <ExportFormChoice form="parts_flat" isHeld={false} onChange={vi.fn()} {...over} />,
);
const theChoice = () => screen.getByRole('combobox', { name: 'matter-bridge.labels.export-form' });

describe('ExportFormChoice', () => {
  it('shows the form with its hint, and asks for another one picked', async () => {
    const onChange = vi.fn();
    const { container } = showChoice({ onChange });

    expect(screen.getByText('matter-bridge.labels.export-form-parts_flat')).toBeInTheDocument();
    expect(screen.getByText(/export-form-parts_flat-hint/))
      .toHaveTextContent('matter-bridge.labels.export-form-parts_flat-hint matter-bridge.labels.export-form-hint');

    fireEvent.mouseDown(container.querySelector('.dropdown__control'));
    fireEvent.click(await screen.findByText('matter-bridge.labels.export-form-parts_nested'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('parts_nested');
  });

  it.each<{ lock: MatterBridgeSettingLock }>([{ lock: 'paired' }, { lock: 'pairing' }, { lock: 'remaking' }])(
    'is held and says why when the bridge says $lock',
    ({ lock }) => {
      showChoice({ form: 'devices_compound', lock, isHeld: true });

      expect(theChoice()).toBeDisabled();
      expect(screen.getByText(/export-form-hint/)).toHaveTextContent(`matter-bridge.labels.setting-locked-${lock}`);
    },
  );

  it('shows no form and no lock, and keeps the choice free, for a bridge older than the page', () => {
    showChoice({ form: undefined });

    expect(theChoice()).toBeEnabled();
    expect(screen.getByText('matter-bridge.labels.export-form-hint')).toBeInTheDocument();
    expect(screen.queryByText(/export-form-undefined|setting-locked/)).not.toBeInTheDocument();
  });
});
