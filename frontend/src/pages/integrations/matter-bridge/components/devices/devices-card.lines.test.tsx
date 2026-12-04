// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen } from '@/test/render';
import { makeFabric, makeNotGivenPart, makePart, makeParts } from '../../fixtures';
import { lineOf, partRows } from '../../test-helpers';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

describe('DevicesCard', () => {
  it('shows the first channel by reading alone, others with role or reason, a colour by swatch', () => {
    showCard(makeParts([makePart(1, 1, {
      channels: [
        { role: 'on_off', control: 'lamp/K1', status: 'ok', text: 'on' },
        { role: 'brightness', control: 'lamp/level', status: 'ok', text: '50 %' },
        { role: 'color', control: 'lamp/rgb', status: 'ok', text: '#FF0000', colour: '#FF0000' },
        { role: 'color_temperature', control: 'lamp/cct', status: 'error', code: 'unit_unknown' },
      ],
    })]));

    expect(screen.queryByText('configurator.roles.on_off')).not.toBeInTheDocument();
    expect(screen.getAllByText(/^configurator\.roles\./).map((role) => role.textContent)).toEqual([
      'configurator.roles.brightness', 'configurator.roles.color', 'configurator.roles.color_temperature',
    ]);
    expect(['matter-bridge.labels.state-on', '50 %', '— matter-bridge.labels.reason-unit_unknown']
      .map((text) => lineOf(text))).toEqual(['plain', 'plain', 'problem']);
    expect(screen.getByText('50 %').firstElementChild).toBeNull();
    expect(screen.getByText('#FF0000').firstElementChild).toHaveStyle({ background: '#FF0000' });
  });

  it.each([
    { code: 'type_held', status: 'off', how: 'quiet' },
    { code: 'tail_repeated', status: 'error', how: 'problem' },
    // No status of its reason yet: its endpoint is being built this second.
    { code: 'type_unsupported', status: null, how: 'quiet' },
  ] as const)('shows a part not given for $code grey, its reason in a $how line', ({ code, status, how }) => {
    showCard(makeParts([makePart(1), makeNotGivenPart(2, code, status)]));

    expect(partRows().map((row) => (row.classList.contains('matterBridge-rowOff') ? 'grey' : 'plain')))
      .toEqual(['plain', 'grey']);
    expect(lineOf('matter-bridge.labels.not-passed')).toBe(how);
    expect(screen.getByText(`— matter-bridge.labels.reason-${code}`)).toBeInTheDocument();
  });

  it.each([
    { answer: 'yes', of: 2, said: 'matter-bridge.labels.apps-all(count=2)', how: 'plain' },
    { answer: 'yes', of: 1, said: 'Yandex', how: 'plain' },
    { answer: 'no', of: 2, said: 'matter-bridge.labels.apps-no(names=Aqara)', how: 'problem' },
    { answer: 'unknown', of: 2, said: 'matter-bridge.labels.apps-unknown(names=Aqara)', how: 'quiet' },
  ] as const)('shows the worst answer $answer of $of apps in a $how line', ({
    answer, of, said, how,
  }) => {
    // Yandex shows the part; Aqara, the second app, gives the answer of the row.
    const answers = [{ index: 1, answer: 'yes' as const }, { index: 2, answer }].slice(0, of);
    showCard(makeParts([makePart(1, 1, { followed_by: { answer, of, answers } })]), {
      fabrics: [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')],
    });

    expect(lineOf(said)).toBe(how);
  });
});
