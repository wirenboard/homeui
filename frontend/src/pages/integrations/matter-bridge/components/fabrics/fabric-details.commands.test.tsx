// @vitest-environment happy-dom
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import { NOW } from '@/stores/matter-bridge/fixtures';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeCommand, makeFabric, makeReading } from '../../fixtures';
import { sectionOf } from '../../test-helpers';
import { FabricDetails } from './fabric-details';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

// The brightness of 40 % that went to a dimmer as 102 of 255, along with switching it on.
const DIMMED = makeCommand({
  action: null,
  asked: [
    { role: 'brightness', value: '102', reading: makeReading(null, '40', '%') },
    { role: 'on_off', value: '1', reading: makeReading('on') },
  ],
  from: { name: 'hub.local', address: null },
});
const ASKED = `${roleLabel('brightness')}: 40 units.%, ${roleLabel('on_off')}: matter-bridge.labels.reading-on`;
const WRITTEN = 'matter-bridge.labels.command-written(values=brightness=102, on_off=1)';

describe('FabricDetails', () => {
  describe('a command', () => {
    beforeEach(() => {
      vi.mocked(copyToClipboard).mockClear();
      render(
        <FabricDetails
          fabric={makeFabric(2, 'Aqara', { commands: { count: 1, recent: [DIMMED] } })}
          now={NOW}
          isChecking={false}
          onCheck={vi.fn()}
        />,
      );
    });

    it('shows each write in the units of Matter, as the part shows its values, not what the control got', () => {
      const command = within(sectionOf('matter-bridge.labels.section-commands')).getByRole('definition');

      expect(within(command).getByText(`matter-bridge.labels.command(part=Hall socket|asked=${ASKED})`))
        .toBeVisible();
      expect(within(command).getByText(WRITTEN)).not.toBeVisible();
    });

    it('copies what went to the controls too, in brackets after the sender', () => {
      const at = within(sectionOf('matter-bridge.labels.section-commands')).getByRole('term').textContent;
      fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

      const [[text]] = vi.mocked(copyToClipboard).mock.calls;
      expect(text.split('\n')).toContain(
        `${at}: matter-bridge.labels.command(part=Hall socket|asked=${ASKED}) `
        + `(matter-bridge.labels.command-from(controller=hub.local)) (${WRITTEN})`,
      );
    });
  });
});
