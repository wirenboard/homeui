// @vitest-environment happy-dom
import type { MatterBridgeSettingLock } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { useFloatingRoot } from '../../test-helpers';
import { DeviceStructureChoice } from './device-structure-choice';
import type { DeviceStructureChoiceProps } from './types';

useFloatingRoot();

const showChoice = (over: Partial<DeviceStructureChoiceProps> = {}) => render(
  <DeviceStructureChoice structure="part_as_flat_device" isHeld={false} onChange={vi.fn()} {...over} />,
);
const theChoice = () => screen.getByRole('combobox', { name: 'matter-bridge.labels.device-structure' });

describe('DeviceStructureChoice', () => {
  it('shows the structure with its hint, and asks for another one picked', async () => {
    const onChange = vi.fn();
    const { container } = showChoice({ onChange });

    expect(screen.getByText('matter-bridge.labels.device-structure-part_as_flat_device')).toBeInTheDocument();
    expect(screen.getByText(/device-structure-part_as_flat_device-hint/))
      .toHaveTextContent(
        'matter-bridge.labels.device-structure-part_as_flat_device-hint matter-bridge.labels.device-structure-hint',
      );

    fireEvent.mouseDown(container.querySelector('.dropdown__control'));
    fireEvent.click(await screen.findByText('matter-bridge.labels.device-structure-part_as_nested_device'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('part_as_nested_device');
  });

  it.each<{ lock: MatterBridgeSettingLock }>([{ lock: 'paired' }, { lock: 'pairing' }, { lock: 'remaking' }])(
    'is held and says why when the bridge says $lock',
    ({ lock }) => {
      showChoice({ structure: 'parts_as_composed_device', lock, isHeld: true });

      expect(theChoice()).toBeDisabled();
      expect(screen.getByText(/device-structure-hint/))
        .toHaveTextContent(`matter-bridge.labels.setting-locked-${lock}`);
    },
  );

  it('shows no structure and no lock, and keeps the choice free, for a bridge older than the page', () => {
    showChoice({ structure: undefined });

    expect(theChoice()).toBeEnabled();
    expect(screen.getByText('matter-bridge.labels.device-structure-hint')).toBeInTheDocument();
    expect(screen.queryByText(/device-structure-undefined|setting-locked/)).not.toBeInTheDocument();
  });
});
