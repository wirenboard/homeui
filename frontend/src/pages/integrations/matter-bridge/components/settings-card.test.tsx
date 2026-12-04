// @vitest-environment happy-dom
import type { MatterBridgeSettings } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { buttonState } from '../test-helpers';
import type { SettingsCardProps } from '../types';
import { SettingsCard } from './settings-card';

// The card «Настройки»: the switches of the bridge and the line of the pairing code.

const ALL_OFF: MatterBridgeSettings = { name_in_model: false, parts_apart: false, detailed_journal: false };

const showCard = (over: Partial<SettingsCardProps> = {}) => render(
  <SettingsCard
    settings={ALL_OFF}
    isSaving={false}
    hasFailed={false}
    fixed={[]}
    canChangeCode
    onChange={vi.fn()}
    onNewCode={vi.fn()}
    {...over}
  />,
);

const theSwitch = (name: string) => screen.getByRole('checkbox', { name });

describe('SettingsCard, the switches', () => {
  // Each switch: the setting it holds, its name and its explanation. parts_apart is free while the bridge
  // does not name it as fixed.
  const SWITCHES = [
    ['name_in_model', 'matter-bridge.labels.name-in-model', 'matter-bridge.labels.name-in-model-hint'],
    ['detailed_journal', 'matter-bridge.labels.detailed-journal', 'matter-bridge.labels.detailed-journal-hint'],
    ['parts_apart', 'matter-bridge.labels.parts-apart', 'matter-bridge.labels.parts-apart-hint'],
  ] as const;

  it.each(SWITCHES)('shows %s as the bridge holds it, named and explained', (setting, name, hint) => {
    showCard({ settings: { ...ALL_OFF, [setting]: true } });

    expect(theSwitch(name)).toBeChecked();
    expect(theSwitch(name)).toHaveAccessibleDescription(hint);
  });

  it.each(SWITCHES)('asks to turn %s alone on, leaving the switch to the bridge', (setting, name) => {
    const onChange = vi.fn();
    showCard({ onChange });

    fireEvent.click(theSwitch(name));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: true });
    // Nothing confirmed the change here: the switch shows what the bridge holds.
    expect(theSwitch(name)).not.toBeChecked();
  });

  it.each(SWITCHES)('asks to turn %s alone off', (setting, name) => {
    const onChange = vi.fn();
    showCard({ settings: { ...ALL_OFF, [setting]: true }, onChange });

    fireEvent.click(theSwitch(name));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: false });
  });

  it.each(SWITCHES)('locks %s while a change of any setting is on its way', (_setting, name) => {
    showCard({ isSaving: true });

    expect(theSwitch(name)).toBeDisabled();
  });

  it('shows a fixed setting on and locked, says why, others free', () => {
    showCard({ settings: { ...ALL_OFF, parts_apart: true }, fixed: ['parts_apart'] });

    expect(theSwitch('matter-bridge.labels.parts-apart')).toBeChecked();
    expect(theSwitch('matter-bridge.labels.parts-apart')).toBeDisabled();
    expect(theSwitch('matter-bridge.labels.parts-apart'))
      .toHaveAccessibleDescription('matter-bridge.labels.parts-apart-hint matter-bridge.labels.setting-fixed');
    expect(theSwitch('matter-bridge.labels.name-in-model')).toBeEnabled();
    expect(theSwitch('matter-bridge.labels.detailed-journal')).toBeEnabled();
  });

  it.each([
    ['did not go through', true, 1],
    ['went through', false, 0],
  ])('says that the change failed only when it %s', (_when, hasFailed, said) => {
    showCard({ hasFailed });

    expect(screen.queryAllByText('matter-bridge.labels.settings-failed')).toHaveLength(said);
  });
});

describe('SettingsCard, the pairing code', () => {
  it.each([
    ['the bridge may change it', {}, 'pairing-code-hint', 'enabled'],
    ['a fabric is being added', { canChangeCode: false }, 'pairing-code-busy', 'absent'],
    ['the bridge is off the network', { isOffline: true }, 'pairing-code-offline', 'absent'],
    ['offline while a fabric is added', { isOffline: true, canChangeCode: false }, 'pairing-code-offline', 'absent'],
    ['a request is on its way', { isCodeBusy: true }, 'pairing-code-hint', 'disabled'],
  ] as const)('keeps the line of the code and says what helps when %s', (_when, over, hint, button) => {
    showCard(over);

    expect(screen.getByText('matter-bridge.labels.pairing-code')).toBeInTheDocument();
    expect(screen.getByText(`matter-bridge.labels.${hint}`)).toBeInTheDocument();
    expect(buttonState('matter-bridge.buttons.new-code')).toBe(button);
  });

  it('asks to change the code when its button is pressed', () => {
    const onNewCode = vi.fn();
    showCard({ onNewCode });

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.new-code' }));
    expect(onNewCode).toHaveBeenCalledTimes(1);
  });
});
