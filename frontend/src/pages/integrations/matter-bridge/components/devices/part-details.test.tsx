// @vitest-environment happy-dom
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import type { MatterBridgeFabric, MatterBridgePart } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import {
  makeChannel, makeFabric, makeUnexposedPart, makePart, makeReading, shortIdOf,
} from '../../fixtures';
import {
  factIn, factsIn, sectionOf,
} from '../../test-helpers';
import { PartDetails } from './part-details';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const showDetails = (part: MatterBridgePart, fabrics: MatterBridgeFabric[] = [makeFabric(1, 'Yandex')]) => render(
  <PartDetails part={part} fabrics={fabrics} />,
);

const DIMMABLE = {
  variant: 'DimmableLight[OnOff,LevelControl]',
  device_type: { id: 0x0101, name: 'DimmableLight' },
  device_types: [{ id: 0x0101, name: 'DimmableLight' }],
  name: 'Kitchen lamp',
  name_truncated: false,
  name_source: 'part' as const,
};

describe('PartDetails', () => {
  it('shows the answer of each fabric by name or number and the reasons for one that passes the part by', () => {
    showDetails(makePart(1, 1, {
      subscription_per_fabric: {
        not_subscribed_fabrics: [2],
        answers: [
          { index: 1, answer: 'yes' }, { index: 2, answer: 'no' }, { index: 3, answer: 'wildcard' },
          { index: 4, answer: 'none' },
        ],
      },
    }));
    const fabricsSection = sectionOf('matter-bridge.labels.section-fabrics');

    expect(factsIn(fabricsSection)).toEqual([
      ['Yandex', 'matter-bridge.labels.fabric-says-yes'], ['#2', 'matter-bridge.labels.fabric-says-no'],
      ['#3', 'matter-bridge.labels.fabric-says-wildcard'], ['#4', 'matter-bridge.labels.fabric-says-none'],
    ]);
    expect(within(fabricsSection).getAllByRole('listitem').map((reason) => reason.textContent)).toEqual([
      'matter-bridge.labels.app-no-added-later', 'matter-bridge.labels.app-no-type',
    ]);
  });

  it('gives no reasons where no fabric passes the part by', () => {
    showDetails(makePart(1, 1, {
      subscription_per_fabric: { not_subscribed_fabrics: [], answers: [{ index: 1, answer: 'wildcard' }] },
    }));

    expect(within(sectionOf('matter-bridge.labels.section-fabrics')).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('shows every channel with its reading or reason and its control', () => {
    showDetails(makePart(1, 1, {
      channels: [
        makeChannel('on_off', 'wb-led_150/K1', makeReading('off')),
        makeChannel('brightness', 'wb-led_150/Level', makeReading(null, '50', '%')),
        { role: 'color_temperature', control: 'wb-led_150/CCT', status: 'error', code: 'unit_unknown' },
      ],
    }));

    expect(within(sectionOf('matter-bridge.labels.section-channels')).getAllByRole('definition')
      .map((value) => within(value).getAllByText(/./).map((line) => line.textContent))).toEqual([
      ['matter-bridge.labels.reading-off', 'wb-led_150/K1'],
      ['50 units.%', 'wb-led_150/Level'],
      ['matter-bridge.labels.reason-unit_unknown', 'wb-led_150/CCT'],
    ]);
  });

  it.each([
    {
      endpoint: 7,
      zone: { id: 'z1', name: 'Kitchen' },
      facts: [
        ['matter-bridge.labels.fact-matter-type', 'DimmableLight (0x0101)'],
        ['matter-bridge.labels.fact-matter-model', 'Kitchen lamp'],
        ['matter-bridge.labels.fact-config-name', 'Kitchen lamp'],
        ['matter-bridge.labels.fact-matter-zone', 'matter-bridge.labels.zone-as-room(zone=Kitchen)'],
        ['matter-bridge.labels.fact-endpoint', '7'],
      ],
    },
    {
      endpoint: null,
      zone: null,
      facts: [
        ['matter-bridge.labels.fact-matter-type', 'DimmableLight (0x0101)'],
        ['matter-bridge.labels.fact-matter-model', 'Kitchen lamp'],
        ['matter-bridge.labels.fact-config-name', 'Kitchen lamp'],
        ['matter-bridge.labels.fact-matter-zone', 'matter-bridge.labels.none'],
        ['matter-bridge.labels.fact-endpoint', 'matter-bridge.labels.unknown'],
      ],
    },
  ] as const)('shows what apps get for the endpoint $endpoint', ({
    endpoint, zone, facts,
  }) => {
    showDetails(makePart(1, 1, {
      name: 'Kitchen lamp',
      matter: {
        ...DIMMABLE, model: 'Kitchen lamp', left_out: [], endpoint, parent_endpoint: null,
      },
      device: { zone },
    }));

    expect(factsIn(sectionOf('matter-bridge.labels.section-exposed'))).toEqual(facts);
  });

  it('shows each thing apps do not get of a part on a line of its own, before its endpoint', () => {
    showDetails(makePart(1, 1, {
      matter: {
        ...DIMMABLE,
        model: 'Kitchen lamp',
        left_out: [{
          code: 'after_power_loss',
          what: { ru: 'Поведение после отключения питания', en: 'Power-on behaviour' },
          text: {
            ru: 'мост этим не управляет, поэтому в приложениях такой настройки нет',
            en: 'the bridge does not control this, so apps do not have this setting',
          },
        }, {
          code: 'on_level',
          what: { ru: 'Уровень при включении', en: 'On level' },
          text: {
            ru: 'с какой яркостью включиться, решает сама лампа, поэтому в приложениях такой настройки нет',
            en: 'the lamp decides the level it comes on at, so apps do not have this setting',
          },
        }],
        endpoint: 9,
        parent_endpoint: null,
      },
    }));

    expect(factsIn(sectionOf('matter-bridge.labels.section-exposed')).slice(-3)).toEqual([
      ['Power-on behaviour', 'the bridge does not control this, so apps do not have this setting'],
      ['On level', 'the lamp decides the level it comes on at, so apps do not have this setting'],
      ['matter-bridge.labels.fact-endpoint', '9'],
    ]);
  });

  it('shows the endpoint of the bridged device a part stands under, last of what apps get', () => {
    showDetails(makePart(1, 1, {
      matter: {
        ...DIMMABLE, model: 'Strip', left_out: [], endpoint: 9, parent_endpoint: 8,
      },
    }));

    expect(factsIn(sectionOf('matter-bridge.labels.section-exposed')).slice(-2)).toEqual([
      ['matter-bridge.labels.fact-endpoint', '9'],
      ['matter-bridge.labels.fact-parent', 'matter-bridge.labels.parent-endpoint(endpoint=8)'],
    ]);
  });

  it('copies the name, number, reason and channels as text, the control in brackets', () => {
    showDetails(makeUnexposedPart(1, 'type_unsupported', 'off', {
      name: 'Motion', channels: [makeChannel('motion', 'wb-msw-v4_90/Motion', makeReading('no_motion'))],
    }));

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(copyToClipboard).toHaveBeenCalledWith([
      'Motion',
      `matter-bridge.labels.fact-short-id: ${shortIdOf(1, 1)}`,
      '',
      'matter-bridge.labels.section-not-exposed',
      'matter-bridge.labels.fact-reason: matter-bridge.labels.reason-type_unsupported',
      '',
      'matter-bridge.labels.section-channels',
      `${roleLabel('motion')}: matter-bridge.labels.reading-no_motion (wb-msw-v4_90/Motion)`,
    ].join('\n'));
  });

  it('shows only the reason of a part not exposed, as unknown when the bridge gave none', () => {
    showDetails(makeUnexposedPart(1, null, 'off', { reason: null }));

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent))
      .toEqual(['matter-bridge.labels.section-not-exposed']);
    expect(factIn(sectionOf('matter-bridge.labels.section-not-exposed'), 'matter-bridge.labels.fact-reason'))
      .toBe('matter-bridge.labels.unknown');
  });
});
