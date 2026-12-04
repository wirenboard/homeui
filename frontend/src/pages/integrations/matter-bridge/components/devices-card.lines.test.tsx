// @vitest-environment happy-dom
import type { MatterBridgeFollowedBy, MatterBridgeParts } from '@/stores/matter-bridge';
import { render, screen } from '@/test/render';
import { makeFabric, makeNotGivenPart, makePart, makeParts } from '../fixtures';
import { lineOf, rowsOf, swatchOf } from '../test-helpers';
import type { DevicesCardProps } from '../types';
import { DevicesCard } from './devices-card';

// The lines of the row of a part: what is passed to Matter and which apps show it, in both layouts.
// The words of the page show what they were given.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
const { mobile } = vi.hoisted(() => ({ mobile: { is: false } }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => mobile.is }));

// Used by several groups below.
const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

const WHERE = [['in the table', false], ['on a phone', true]] as const;

describe.each(WHERE)('DevicesCard %s, what a row says is passed', (_where, isMobile) => {
  beforeEach(() => {
    mobile.is = isMobile;
  });

  it('shows the first channel by reading alone, naming the ones after', () => {
    showCard(makeParts([makePart(1, 1, {
      channels: [
        { role: 'on_off', control: 'lamp/K1', status: 'ok', text: 'on' },
        { role: 'brightness', control: 'lamp/level', status: 'ok', text: '50 %' },
      ],
    })]));

    expect(lineOf('matter-bridge.labels.state-on')).toBe('plain');
    expect(screen.queryByText('configurator.roles.on_off')).not.toBeInTheDocument();
    expect(screen.getByText('configurator.roles.brightness')).toBeInTheDocument();
    expect(lineOf('50 %')).toBe('plain');
  });

  it('shows a sensor reading as is, with a swatch for a colour', () => {
    showCard(makeParts([makePart(1, 1, {
      channels: [
        { role: 'temperature', control: 'probe/T', status: 'ok', text: '10.0 °C' },
        { role: 'color', control: 'lamp/rgb', status: 'ok', text: '#FF0000', colour: '#FF0000' },
      ],
    })]));

    expect(swatchOf('10.0 °C')).toBeNull();
    expect(swatchOf('#FF0000')).toHaveStyle({ background: '#FF0000' });
  });

  it.each([
    ['problem', 'error', 'unit_unknown'],
    ['quiet', 'off', 'role_unused'],
  ] as const)('names a channel not passed and says why, drawn as %s', (how, status, code) => {
    showCard(makeParts([makePart(1, 1, {
      channels: [{ role: 'color_temperature', control: 'lamp/cct', status, code }],
    })]));

    expect(screen.getByText('configurator.roles.color_temperature')).toBeInTheDocument();
    expect(lineOf(`— matter-bridge.labels.reason-${code}`)).toBe(how);
  });

  it.each([
    ['held back from this version', 'type_held', 'off', 'quiet'],
    ['copied by hand', 'tail_repeated', 'error', 'problem'],
    // No status of its reason yet: its endpoint is being built this second.
    ['whose endpoint is being built', 'type_unsupported', null, 'quiet'],
  ] as const)('draws a part %s grey, its reason in one line', (
    _what, code, status, how,
  ) => {
    showCard(makeParts([makePart(1), makeNotGivenPart(2, code, status)]));

    expect(rowsOf()).toEqual(['plain', 'grey']);
    expect(lineOf('matter-bridge.labels.not-passed')).toBe(how);
    expect(screen.getByText(`— matter-bridge.labels.reason-${code}`)).toBeInTheDocument();
  });
});

describe.each(WHERE)('DevicesCard %s, which apps show a part', (_where, isMobile) => {
  beforeEach(() => {
    mobile.is = isMobile;
  });

  const FABRICS = [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')];
  // What the bridge says: the worst answer, and the answer of the app of each fabric.
  const BOTH_SHOW: MatterBridgeFollowedBy = {
    answer: 'yes', of: 2, answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'yes' }],
  };
  const YANDEX_SHOWS: MatterBridgeFollowedBy = { answer: 'yes', of: 1, answers: [{ index: 1, answer: 'yes' }] };
  const AQARA_DOES_NOT: MatterBridgeFollowedBy = {
    answer: 'no', of: 2, answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'no' }],
  };
  const AQARA_UNKNOWN: MatterBridgeFollowedBy = {
    answer: 'unknown', of: 2, answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'unknown' }],
  };

  it.each([
    ['every app in two words', BOTH_SHOW, 'matter-bridge.labels.apps-all(count=2)', 'plain'],
    ['the single app by its name', YANDEX_SHOWS, 'Yandex', 'plain'],
    ['the apps that did not take it', AQARA_DOES_NOT, 'matter-bridge.labels.apps-no(names=Aqara)', 'problem'],
    ['the apps that cannot be asked', AQARA_UNKNOWN, 'matter-bridge.labels.apps-unknown(names=Aqara)', 'quiet'],
  ] as const)('names %s', (_what, followed, said, how) => {
    showCard(makeParts([makePart(1, 1, { followed_by: followed })]), { fabrics: FABRICS });

    expect(lineOf(said)).toBe(how);
  });

  it('says nothing of apps for a part given to none', () => {
    showCard(makeParts([makeNotGivenPart(1, 'type_held', 'off')]), { fabrics: FABRICS });

    expect(screen.queryByText(/^matter-bridge\.labels\.apps-/)).not.toBeInTheDocument();
  });
});
