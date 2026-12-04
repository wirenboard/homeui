// @vitest-environment happy-dom
import type { MatterFabric, MatterFabricController } from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { keyOf, makeController, makeFabric } from '../fixtures';
import {
  factIn, factsIn, isMarked, sectionOf,
} from '../test-helpers';
import { FabricDetails } from './fabric-details';

// The controllers of a fabric in its details: the same rows for each, what is not known said in a word.
// The words of the page show what they were given, so a test sees what a sentence says.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const showDetails = (fabric: MatterFabric) => render(
  <FabricDetails fabric={fabric} now={NOW} isChecking={false} hasCheckFailed={false} onCheck={vi.fn()} />,
);

describe('FabricDetails, how a controller reads', () => {
  // A hub that tells all of itself, and what its block says.
  const HUB: MatterFabricController = {
    name: 'hub.local',
    mac: '58:3b:d9:04:71:c2',
    address: 'fd00::7',
    subscriptions: 1,
    watching: { kind: 'all', of: 2, followed: [keyOf(10, 1), keyOf(11, 1)], missing: [] },
    heard_at: NOW - 5 * MINUTE,
    matter: { version: '1.4.1', data_model_revision: 18, interaction_model_revision: 12 },
    role: 'works',
    role_name: 'controller',
  };
  const HUB_READS = [
    ['matter-bridge.labels.fact-controller-name', 'hub.local'],
    ['matter-bridge.labels.fact-controller-mac', '58:3b:d9:04:71:c2'],
    ['matter-bridge.labels.fact-controller-address', 'fd00::7'],
    ['matter-bridge.labels.fact-subscriptions', '1'],
    ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.watching-all(count=2)'],
    ['matter-bridge.labels.fact-heard', '5 minutes ago'],
    ['matter-bridge.labels.fact-matter', '1.4.1'],
    ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.revision(revision=18)'],
    ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.revision(revision=12)'],
  ];
  // A phone the fabric was paired from, which told nothing and holds no session, and what its block says.
  const PHONE: MatterFabricController = {
    name: null, mac: null, address: null, subscriptions: 0, role: 'paired', role_name: 'commissioner',
  };
  const PHONE_READS = [
    ['matter-bridge.labels.fact-controller-name', 'matter-bridge.labels.controller-nameless'],
    ['matter-bridge.labels.fact-controller-mac', 'matter-bridge.labels.unknown'],
    ['matter-bridge.labels.fact-controller-address', 'matter-bridge.labels.unknown'],
    ['matter-bridge.labels.fact-subscriptions', 'matter-bridge.labels.none'],
    ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.none'],
    ['matter-bridge.labels.fact-heard', 'matter-bridge.labels.unknown'],
    ['matter-bridge.labels.fact-matter', 'matter-bridge.labels.unknown'],
    ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.unknown'],
    ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.unknown'],
  ];

  it.each([
    ['one that tells all of itself', HUB, HUB_READS],
    ['one that told nothing', PHONE, PHONE_READS],
  ])('reads %s in the same rows and order, unknowns in a word', (_what, controller, reads) => {
    showDetails(makeFabric(2, 'Aqara', { controllers: [controller] }));

    expect(factsIn(sectionOf('matter-bridge.labels.controller'))).toEqual(reads);
  });

  it('calls a controller that declared no Matter version older than 1.3', () => {
    showDetails(makeFabric(2, 'Aqara', {
      controllers: [makeController({
        matter: { version: null, data_model_revision: null, interaction_model_revision: null },
      })],
    }));

    expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-matter'))
      .toBe('matter-bridge.labels.specification-old');
  });
});

describe('FabricDetails, the title of a controller', () => {
  // Local time, so the minute is the same in any time zone.
  const PAIRED_AT = new Date(2027, 0, 15, 14, 5).getTime();

  it.each([
    ['works', 'controller', 'controller', 'works(date=15/01/2027, 14:05)'],
    ['works_paired', 'controller_commissioner', 'controller-commissioner', 'works-paired(date=15/01/2027, 14:05)'],
    ['paired', 'commissioner', 'commissioner', 'paired(date=15/01/2027, 14:05)'],
    ['paired_alone', 'commissioner', 'commissioner', 'paired(date=15/01/2027, 14:05)'],
    ['silent', 'controller', 'controller', 'silent(date=15/01/2027, 14:05)'],
    ['idle', 'controller', 'controller', 'idle(date=15/01/2027, 14:05)'],
  ] as const)('titles role "%s" by its bridge name, then what it does', (role, roleName, name, says) => {
    showDetails(makeFabric(2, 'Aqara', {
      paired_at: PAIRED_AT, controllers: [makeController({ role, role_name: roleName })],
    }));

    expect(screen.getByRole('heading', { level: 5 }).textContent)
      .toBe(`matter-bridge.labels.role-${name} - matter-bridge.labels.role-says-${says}`);
  });

  it('says a pairing without its date when the bridge kept none', () => {
    showDetails(makeFabric(2, 'Aqara', {
      paired_at: undefined,
      controllers: [
        makeController({ role: 'paired', role_name: 'commissioner' }),
        makeController({ role: 'works_paired', role_name: 'controller_commissioner' }),
      ],
    }));

    expect(screen.getAllByRole('heading', { level: 5 }).map((title) => title.textContent)).toEqual([
      'matter-bridge.labels.role-commissioner - matter-bridge.labels.role-says-paired-undated',
      'matter-bridge.labels.role-controller-commissioner - matter-bridge.labels.role-says-works-paired-undated',
    ]);
  });
});

describe('FabricDetails, the controllers of a fabric', () => {
  it.each([
    ['one controller under a heading in the singular', [makeController()], 'matter-bridge.labels.controllers-about', 1],
    ['no controller with a sentence', [], 'matter-bridge.labels.controllers-none', 0],
  ])('says %s', (_what, controllers, note, blocks) => {
    showDetails(makeFabric(2, 'Aqara', { controllers }));

    expect(sectionOf('matter-bridge.labels.controller')).toHaveTextContent(note);
    expect(screen.queryAllByRole('heading', { level: 5 })).toHaveLength(blocks);
  });

  it('says which parts a controller misses and marks only those two facts', () => {
    showDetails(makeFabric(2, 'Aqara', {
      controllers: [makeController({
        subscriptions: 3,
        watching: {
          kind: 'some', of: 2, followed: [keyOf(10, 1)], missing: [keyOf(11, 1)], missing_names: ['Hall socket'],
        },
      })],
    }));
    const controller = sectionOf('matter-bridge.labels.controller');

    expect(factIn(controller, 'matter-bridge.labels.fact-watching'))
      .toBe('matter-bridge.labels.watching-some(count=1|of=2)');
    expect(factIn(controller, 'matter-bridge.labels.fact-not-watching')).toBe('Hall socket');
    expect([
      isMarked('matter-bridge.labels.fact-watching'),
      isMarked('matter-bridge.labels.fact-not-watching'),
      isMarked('matter-bridge.labels.fact-subscriptions'),
    ]).toEqual([true, true, false]);
  });

  it('names three parts a controller misses and counts the rest', () => {
    const missing = [keyOf(20, 1), keyOf(21, 1), keyOf(22, 1), keyOf(23, 1), keyOf(24, 1)];
    showDetails(makeFabric(2, 'Aqara', {
      controllers: [makeController({
        watching: {
          kind: 'some',
          of: 7,
          followed: [keyOf(10, 1), keyOf(11, 1)],
          missing,
          missing_names: ['Relay 20', 'Relay 21', 'Relay 22', 'Relay 23', 'Relay 24'],
        },
      })],
    }));

    expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-not-watching'))
      .toBe('matter-bridge.labels.missing-more(names=Relay 20, Relay 21, Relay 22|count=2)');
  });
});
