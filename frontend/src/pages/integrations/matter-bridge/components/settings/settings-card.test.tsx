// @vitest-environment happy-dom
import type { MatterBridgeSettings } from '@/stores/matter-bridge';
import { fireEvent, render, screen } from '@/test/render';
import { buttonState } from '../../test-helpers';
import { SettingsCard } from './settings-card';
import type { SettingsCardProps } from './types';

const ALL_OFF: MatterBridgeSettings = {
  name_in_model: false, export_new_devices: false, export_form: 'parts_flat', detailed_journal: false,
};

const showCard = (over: Partial<SettingsCardProps> = {}) => render(
  <SettingsCard
    settings={ALL_OFF}
    hasSettingsFailed={false}
    locked={{}}
    canChangeCode
    onChange={vi.fn()}
    {...over}
  />,
);

const theSwitch = (name: string) => screen.getByRole('checkbox', { name });

describe('SettingsCard', () => {
  describe('the switches', () => {
    const SWITCHES = [
      { setting: 'export_new_devices', name: 'matter-bridge.labels.export-new-devices' },
      { setting: 'name_in_model', name: 'matter-bridge.labels.name-in-model' },
      { setting: 'detailed_journal', name: 'matter-bridge.labels.detailed-journal' },
    ];

    it.each(SWITCHES)('shows $setting on with its hint and calls onChange with it alone off', ({ setting, name }) => {
      const onChange = vi.fn();
      showCard({ settings: { ...ALL_OFF, [setting]: true }, onChange });

      expect(theSwitch(name)).toBeChecked();
      expect(theSwitch(name)).toHaveAccessibleDescription(`${name}-hint`);

      fireEvent.click(theSwitch(name));

      expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: false });
    });

    it.each(SWITCHES)('calls onChange with $setting alone on', ({ setting, name }) => {
      const onChange = vi.fn();
      showCard({ onChange });

      fireEvent.click(theSwitch(name));

      expect(onChange).toHaveBeenCalledExactlyOnceWith({ [setting]: true });
    });

    it.each(SWITCHES)('shows $setting as asked and holds only it while it is on its way', ({ setting, name }) => {
      showCard({ saving: { [setting]: true } });

      expect(theSwitch(name)).toBeChecked();
      expect(theSwitch(name)).toBeDisabled();
      SWITCHES.filter((other) => other.setting !== setting).forEach((other) => {
        expect(theSwitch(other.name)).not.toBeChecked();
        expect(theSwitch(other.name)).toBeEnabled();
      });
    });

    it('shows a setting the bridge holds fixed disabled with the reason, the others enabled', () => {
      showCard({ settings: { ...ALL_OFF, name_in_model: true }, locked: { name_in_model: 'fixed' } });

      expect(theSwitch('matter-bridge.labels.name-in-model')).toBeChecked();
      expect(theSwitch('matter-bridge.labels.name-in-model')).toBeDisabled();
      expect(theSwitch('matter-bridge.labels.name-in-model'))
        .toHaveAccessibleDescription(
          'matter-bridge.labels.name-in-model-hint matter-bridge.labels.setting-locked-fixed',
        );
      expect(theSwitch('matter-bridge.labels.detailed-journal')).toBeEnabled();
    });
  });

  describe('the form of the devices', () => {
    it('shows no form and no lock, and keeps the choice free, for a bridge older than the page', () => {
      const { export_form: _form, ...older } = ALL_OFF;
      showCard({ settings: older, locked: undefined });

      const choice = screen.getByRole('combobox', { name: 'matter-bridge.labels.export-form' });
      expect(choice).toBeEnabled();
      expect(screen.getByText('matter-bridge.labels.export-form-hint')).toBeInTheDocument();
      expect(screen.queryByText(/export-form-undefined|setting-locked/)).not.toBeInTheDocument();
    });

    it('holds the choice only while a new form is on its way, and says that form', () => {
      const { unmount } = showCard({ saving: { name_in_model: true } });
      expect(screen.getByRole('combobox', { name: 'matter-bridge.labels.export-form' })).toBeEnabled();
      unmount();

      showCard({ saving: { export_form: 'devices_compound' } });
      expect(screen.getByRole('combobox', { name: 'matter-bridge.labels.export-form' })).toBeDisabled();
      expect(screen.getByText(/export-form-devices_compound-hint/)).toBeInTheDocument();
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
