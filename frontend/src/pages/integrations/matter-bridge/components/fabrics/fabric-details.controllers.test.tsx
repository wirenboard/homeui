// @vitest-environment happy-dom
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen, within } from '@/test/render';
import {
  keyOf, makeBareController, makeController, makeFabric,
} from '../../fixtures';
import {
  factIn, factsIn, sectionOf,
} from '../../test-helpers';
import { FabricDetails } from './fabric-details';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const showDetails = (fabric: MatterBridgeFabric) => render(
  <FabricDetails fabric={fabric} now={NOW} isChecking={false} hasCheckFailed={false} onCheck={vi.fn()} />,
);

describe('FabricDetails', () => {
  describe('a controller', () => {
    it.each([
      {
        controller: makeController({ heard_at: NOW - 5 * MINUTE }),
        facts: [
          ['matter-bridge.labels.fact-controller-name', 'hub.local'],
          ['matter-bridge.labels.fact-controller-mac', '58:3b:d9:04:71:c2'],
          ['matter-bridge.labels.fact-controller-address', 'fd00::7'],
          ['matter-bridge.labels.fact-subscriptions', '1'],
          ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.watching-all(count=2)'],
          ['matter-bridge.labels.fact-heard', '5 minutes ago'],
          ['matter-bridge.labels.fact-matter', '1.4.1'],
          ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.revision(revision=18)'],
          ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.revision(revision=12)'],
        ],
      },
      {
        // A phone the fabric was paired from: it told nothing and holds no session.
        controller: makeBareController({ address: null }),
        facts: [
          ['matter-bridge.labels.fact-controller-name', 'matter-bridge.labels.controller-nameless'],
          ['matter-bridge.labels.fact-controller-mac', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-controller-address', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-subscriptions', 'matter-bridge.labels.none'],
          ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.none'],
          ['matter-bridge.labels.fact-heard', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-matter', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.unknown'],
        ],
      },
    ])('shows the same nine facts of a $controller.role_name, an unknown one in a word', ({ controller, facts }) => {
      showDetails(makeFabric(2, 'Aqara', { controllers: [controller] }));

      expect(factsIn(sectionOf('matter-bridge.labels.controller'))).toEqual(facts);
    });

    it('shows a controller that declared no Matter version as older than 1.3', () => {
      showDetails(makeFabric(2, 'Aqara', {
        controllers: [makeController({
          matter: { version: null, data_model_revision: null, interaction_model_revision: null },
        })],
      }));

      expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-matter'))
        .toBe('matter-bridge.labels.specification-old');
    });

    // Local time, so the minute is the same in any time zone.
    const PAIRED_AT = new Date(2027, 0, 15, 14, 5).getTime();
    const DATE = '(date=15/01/2027, 14:05)';

    const roleLine = () => screen.getByRole('heading', { level: 5 }).textContent;

    it.each([
      { role: 'works', roleName: 'controller', heading: 'controller', line: 'works' },
      {
        role: 'works_paired', roleName: 'controller_commissioner', heading: 'controller-commissioner',
        line: 'works-paired',
      },
      { role: 'paired', roleName: 'commissioner', heading: 'commissioner', line: 'paired' },
      { role: 'paired_alone', roleName: 'commissioner', heading: 'commissioner', line: 'paired' },
      { role: 'silent', roleName: 'controller', heading: 'controller', line: 'silent' },
      { role: 'idle', roleName: 'controller', heading: 'controller', line: 'idle' },
    ] as const)('shows what a controller in the role $role does: $line', ({
      role, roleName, heading, line,
    }) => {
      showDetails(makeFabric(2, 'Aqara', {
        paired_at: PAIRED_AT, controllers: [makeController({ role, role_name: roleName })],
      }));

      expect(roleLine()).toBe(`matter-bridge.labels.role-${heading} - matter-bridge.labels.role-says-${line}${DATE}`);
    });

    // The bridge kept no date of the pairing.
    it.each([
      { role: 'paired', roleName: 'commissioner', heading: 'commissioner', line: 'paired-undated' },
      {
        role: 'works_paired', roleName: 'controller_commissioner', heading: 'controller-commissioner',
        line: 'works-paired-undated',
      },
    ] as const)('shows what a controller in the role $role does with no date of the pairing: $line', ({
      role, roleName, heading, line,
    }) => {
      showDetails(makeFabric(2, 'Aqara', {
        paired_at: undefined, controllers: [makeController({ role, role_name: roleName })],
      }));

      expect(roleLine()).toBe(`matter-bridge.labels.role-${heading} - matter-bridge.labels.role-says-${line}`);
    });
  });

  describe('the parts a controller misses', () => {
    it('shows them and marks only the two facts about them', () => {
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
      expect(within(controller).getAllByRole('term')
        .filter((term) => term.querySelector('svg.matterBridge-sign'))
        .map((term) => term.textContent))
        .toEqual(['matter-bridge.labels.fact-watching', 'matter-bridge.labels.fact-not-watching']);
    });

    it('shows three of them by name and counts the rest', () => {
      const missing = [20, 21, 22, 23, 24];
      showDetails(makeFabric(2, 'Aqara', {
        controllers: [makeController({
          watching: {
            kind: 'some',
            of: 7,
            followed: [keyOf(10, 1), keyOf(11, 1)],
            missing: missing.map((n) => keyOf(n, 1)),
            missing_names: missing.map((n) => `Relay ${n}`),
          },
        })],
      }));

      expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-not-watching'))
        .toBe('matter-bridge.labels.missing-more(names=Relay 20, Relay 21, Relay 22|count=2)');
    });
  });
});
