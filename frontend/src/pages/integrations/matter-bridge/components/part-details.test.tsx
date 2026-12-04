// @vitest-environment happy-dom
import type { MatterFabric, MatterBridgeFollowedBy, MatterBridgePart } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import {
  makeFabric, makeNotGivenPart, makePart, shortIdOf,
} from '../fixtures';
import {
  factIn, factsIn, linesIn, sectionOf,
} from '../test-helpers';
import { PartDetails } from './part-details';

// The details of a part under its row. The words of the page show what they were given.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

// Used by several groups below.
const FABRICS = [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')];
const showDetails = (part: MatterBridgePart, fabrics: MatterFabric[] = FABRICS) => render(
  <PartDetails part={part} fabrics={fabrics} onOpenInConfigurator={vi.fn()} />,
);

describe('PartDetails, the apps', () => {
  const AQARA_DOES_NOT: MatterBridgeFollowedBy = {
    answer: 'no', of: 2, answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'no' }],
  };
  const AQARA_UNKNOWN: MatterBridgeFollowedBy = {
    answer: 'unknown', of: 2, answers: [{ index: 1, answer: 'yes' }, { index: 2, answer: 'unknown' }],
  };

  it.each([
    ['does not show it, with the two reasons why', AQARA_DOES_NOT, 'matter-bridge.labels.app-says-no', [
      'matter-bridge.labels.app-no-added-later', 'matter-bridge.labels.app-no-type',
    ]],
    ['cannot be asked yet, with no advice', AQARA_UNKNOWN, 'matter-bridge.labels.app-says-unknown', []],
  ] as const)('says for every app whether it shows the part when one %s', (
    _what, followed, aqara, advice,
  ) => {
    showDetails(makePart(1, 1, { followed_by: followed }));
    const apps = sectionOf('matter-bridge.labels.section-apps');

    expect(factsIn(apps)).toEqual([['Yandex', 'matter-bridge.labels.app-says-yes'], ['Aqara', aqara]]);
    expect(within(apps).queryAllByRole('listitem').map((reason) => reason.textContent)).toEqual(advice);
  });

  it('names an unknown app by the number of its fabric', () => {
    showDetails(makePart(1, 1, { followed_by: AQARA_DOES_NOT }), [makeFabric(1, 'Yandex')]);

    expect(factIn(sectionOf('matter-bridge.labels.section-apps'), '#2')).toBe('matter-bridge.labels.app-says-no');
  });

  it('has no section of the apps while no app is paired', () => {
    showDetails(makePart(1, 1, { followed_by: { answer: 'yes', of: 0, answers: [] } }), []);

    expect(screen.queryByRole('heading', { name: 'matter-bridge.labels.section-apps' })).not.toBeInTheDocument();
  });
});

describe('PartDetails, what is passed and given', () => {
  it('lists every channel with its reading or reason and its control', () => {
    showDetails(makePart(1, 1, {
      channels: [
        { role: 'on_off', control: 'wb-led_150/K1', status: 'ok', text: 'off' },
        { role: 'brightness', control: 'wb-led_150/Level', status: 'ok', text: '50 %' },
        { role: 'color_temperature', control: 'wb-led_150/CCT', status: 'error', code: 'unit_unknown' },
      ],
    }));
    const channels = sectionOf('matter-bridge.labels.section-channels');

    expect(factsIn(channels).map(([role]) => role)).toEqual([
      'configurator.roles.on_off', 'configurator.roles.brightness', 'configurator.roles.color_temperature',
    ]);
    expect(linesIn(channels)).toEqual([
      ['matter-bridge.labels.state-off', 'wb-led_150/K1'],
      ['50 %', 'wb-led_150/Level'],
      ['matter-bridge.labels.reason-unit_unknown', 'wb-led_150/CCT'],
    ]);
  });

  it('says what an app is given: type, name, zone, power, endpoint', () => {
    showDetails(makePart(1, 1, {
      name: 'Kitchen lamp',
      matter: { type: 'Dimmable light', power: 'wired', endpoint: 7 },
      device: { zone: { id: 'z1', name: 'Kitchen' } },
    }));

    expect(factsIn(sectionOf('matter-bridge.labels.section-given'))).toEqual([
      ['matter-bridge.labels.fact-matter-type', 'Dimmable light'],
      ['matter-bridge.labels.fact-matter-name', 'Kitchen lamp'],
      ['matter-bridge.labels.fact-matter-zone', 'matter-bridge.labels.zone-as-room(zone=Kitchen)'],
      ['matter-bridge.labels.fact-power', 'matter-bridge.labels.power-wired'],
      ['matter-bridge.labels.fact-endpoint', '7'],
    ]);
  });

  it('says a word for what is missing instead of dropping the row', () => {
    showDetails(makePart(1, 1, {
      name: 'Kitchen lamp', matter: { type: 'Light', power: null, endpoint: null }, device: { zone: null },
    }));

    // Not "unknown" for the power: the bridge says nothing of the power of a device it knows nothing about.
    expect(factsIn(sectionOf('matter-bridge.labels.section-given'))).toEqual([
      ['matter-bridge.labels.fact-matter-type', 'Light'],
      ['matter-bridge.labels.fact-matter-name', 'Kitchen lamp'],
      ['matter-bridge.labels.fact-matter-zone', 'matter-bridge.labels.none'],
      ['matter-bridge.labels.fact-power', 'matter-bridge.labels.power-none'],
      ['matter-bridge.labels.fact-endpoint', 'matter-bridge.labels.unknown'],
    ]);
  });
});

describe('PartDetails, its number and a part not given', () => {
  it.each([
    ['given to Matter', makePart(1, 2)],
    ['not given to Matter', makeNotGivenPart(1, 'tail_repeated', 'error')],
  ])('says the number of a part %s first, as the journal does', (_what, part) => {
    showDetails(part);

    expect(factsIn(document.body)[0]).toEqual(['matter-bridge.labels.fact-short-id', part.short_id]);
  });

  it('copies its details as text: name, number and why not given', () => {
    showDetails(makeNotGivenPart(1, 'type_held', 'off', { name: 'Smoke' }));

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(copyToClipboard).toHaveBeenCalledWith([
      'Smoke',
      `matter-bridge.labels.fact-short-id: ${shortIdOf(1, 1)}`,
      '',
      'matter-bridge.labels.section-not-passed',
      'matter-bridge.labels.fact-reason: matter-bridge.labels.reason-type_held',
    ].join('\n'));
  });

  it.each([
    ['in the words of the page', 'type_unsupported', 'matter-bridge.labels.reason-type_unsupported'],
    ['as unknown when the bridge said neither a code nor a sentence', null, 'matter-bridge.labels.unknown'],
  ])('says only why a part is not given, %s', (_how, code, said) => {
    showDetails(makeNotGivenPart(1, code, 'off', { reason: null }));

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent))
      .toEqual(['matter-bridge.labels.section-not-passed']);
    expect(factIn(sectionOf('matter-bridge.labels.section-not-passed'), 'matter-bridge.labels.fact-reason')).toBe(said);
  });
});
