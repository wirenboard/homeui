// @vitest-environment happy-dom
import type { MatterBridgeSettings } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { buttonState } from '../../test-helpers';
import { SettingsCard } from './settings-card';
import type { SettingsCardProps } from './types';

const ALL_OFF: MatterBridgeSettings = {
  name_in_model: false, export_new_devices: false, parts_apart: false, detailed_journal: false,
};

const showCard = (over: Partial<SettingsCardProps> = {}) => render(
  <SettingsCard
    settings={ALL_OFF}
    isSaving={false}
    hasSettingsFailed={false}
    fixed={[]}
    canChangeCode
    onChange={vi.fn()}
    {...over}
  />,
);

const theSwitch = (name: string) => screen.getByRole('checkbox', { name });

describe('SettingsCard', () => {
  describe('the switches', () => {
    // parts_apart is asked in a dialog first: matter-bridge.form.test.tsx.
    const SWITCHES = [
      { setting: 'export_new_devices', name: 'matter-bridge.labels.export-new-devices' },
      { setting: 'name_in_model', name: 'matter-bridge.labels.name-in-model' },
      { setting: 'detailed_journal', name: 'matter-bridge.labels.detailed-journal' },
    ];
    const EVERY_SWITCH = [...SWITCHES, { setting: 'parts_apart', name: 'matter-bridge.labels.parts-apart' }];

    it.each(SWITCHES)('shows $setting on with its hint and calls onChange with it alone off', ({ setting, name }) => {
      const onChange = vi.fn();
      showCard({ settings: { ...ALL_OFF, [setting]: true }, onChange });

      expect(theSwitch(name)).toBeChecked();
      expect(theSwitch(name)).toHaveAccessibleDescription(`${name}-hint`);

      fireEvent.click(theSwitch(name));

      expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: false });
    });

    it.each(SWITCHES)('calls onChange with $setting alone on and keeps the switch off', ({ setting, name }) => {
      const onChange = vi.fn();
      showCard({ onChange });

      fireEvent.click(theSwitch(name));

      expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: true });
      // Nothing confirmed the change here: the switch shows what the bridge holds.
      expect(theSwitch(name)).not.toBeChecked();
    });

    it.each(EVERY_SWITCH)('disables $setting while a change of any setting is on its way', ({ name }) => {
      showCard({ isSaving: true });

      expect(theSwitch(name)).toBeDisabled();
    });

    it('shows a fixed setting on and disabled with the reason, the others enabled', () => {
      showCard({ settings: { ...ALL_OFF, parts_apart: true }, fixed: ['parts_apart'] });

      expect(theSwitch('matter-bridge.labels.parts-apart')).toBeChecked();
      expect(theSwitch('matter-bridge.labels.parts-apart')).toBeDisabled();
      expect(theSwitch('matter-bridge.labels.parts-apart'))
        .toHaveAccessibleDescription('matter-bridge.labels.parts-apart-hint matter-bridge.labels.setting-fixed');
      expect(theSwitch('matter-bridge.labels.name-in-model')).toBeEnabled();
      expect(theSwitch('matter-bridge.labels.detailed-journal')).toBeEnabled();
    });
  });

  describe('the pairing code', () => {
    it.each([
      { when: 'the bridge may change it', props: {}, hint: 'hint', button: 'enabled' },
      { when: 'a fabric is being added', props: { canChangeCode: false }, hint: 'busy', button: 'absent' },
      { when: 'the bridge is off the network', props: { isBridgeOffline: true }, hint: 'offline', button: 'absent' },
      {
        when: 'a fabric is being added offline',
        props: { isBridgeOffline: true, canChangeCode: false },
        hint: 'offline',
        button: 'absent',
      },
    ])('shows the code line as $hint, with the new-code button $button, when $when', ({ props, hint, button }) => {
      showCard(props);

      expect(screen.getByText('matter-bridge.labels.pairing-code')).toBeInTheDocument();
      expect(screen.getByText(`matter-bridge.labels.pairing-code-${hint}`)).toBeInTheDocument();
      expect(buttonState('matter-bridge.buttons.new-code')).toBe(button);
    });
  });
});
