// @vitest-environment happy-dom
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen, within } from '@/test/render';
import {
  keyOf, makeBareController, makeController, makeFabric, watchingExplicit,
} from '../../fixtures';
import {
  factIn, factsIn, lineOf, sectionOf,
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
          ['matter-bridge.labels.fact-subscriptions', '1'],
          ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.watching-wildcard'],
          ['matter-bridge.labels.fact-heard', '5 minutes ago'],
          ['matter-bridge.labels.fact-controller-name', 'hub.local'],
          ['matter-bridge.labels.fact-controller-mac', '58:3b:d9:04:71:c2'],
          ['matter-bridge.labels.fact-controller-address', 'fd00::7'],
          ['matter-bridge.labels.fact-matter', '1.4.1'],
          ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.revision(revision=18)'],
          ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.revision(revision=12)'],
        ],
      },
      {
        // A phone the fabric was paired from: it told nothing and holds no session.
        controller: makeBareController({ address: null }),
        facts: [
          ['matter-bridge.labels.fact-subscriptions', 'matter-bridge.labels.none'],
          ['matter-bridge.labels.fact-watching', 'matter-bridge.labels.watching-none'],
          ['matter-bridge.labels.fact-heard', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-controller-name', 'matter-bridge.labels.controller-nameless'],
          ['matter-bridge.labels.fact-controller-mac', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-controller-address', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-matter', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-data-model', 'matter-bridge.labels.unknown'],
          ['matter-bridge.labels.fact-interaction-model', 'matter-bridge.labels.unknown'],
        ],
      },
    ])('shows the facts of a $controller.role_name, the changing ones first', ({ controller, facts }) => {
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

  describe('the parts a controller sees', () => {
    // A subscription with no endpoint named gets every part and says nothing of which the app shows.
    it('says a controller subscribed to all of the bridge gets every part, in a grey line with no sign', () => {
      showDetails(makeFabric(2, 'Aqara', { controllers: [makeController()] }));
      const controller = sectionOf('matter-bridge.labels.controller');

      expect(within(controller).getByText('matter-bridge.labels.watching-wildcard'))
        .toHaveClass('matterBridge-lineQuiet');
      expect(within(controller).queryByText('matter-bridge.labels.fact-not-watching')).not.toBeInTheDocument();
      expect(controller.querySelector('svg.matterBridge-sign')).toBeNull();
    });

    it('says a controller subscribed by endpoint to every part sees them all, with no sign', () => {
      showDetails(makeFabric(1, 'Yandex', {
        controllers: [makeController({ watching: watchingExplicit([keyOf(10, 1), keyOf(11, 1)]) })],
      }));
      const controller = sectionOf('matter-bridge.labels.controller');

      expect(factIn(controller, 'matter-bridge.labels.fact-watching')).toBe('matter-bridge.labels.watching-all(of=2)');
      expect(lineOf('matter-bridge.labels.fact-watching', controller)).toBe('plain');
      expect(within(controller).queryByText('matter-bridge.labels.fact-not-watching')).not.toBeInTheDocument();
    });

    it('shows the parts a controller subscribed by endpoint passes by and marks only the two facts about them', () => {
      showDetails(makeFabric(1, 'Yandex', {
        controllers: [makeController({
          subscriptions: 3,
          watching: watchingExplicit([keyOf(10, 1)], [keyOf(11, 1)], ['Hall socket']),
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
          watching: watchingExplicit(
            [keyOf(10, 1), keyOf(11, 1)], missing.map((n) => keyOf(n, 1)), missing.map((n) => `Relay ${n}`),
          ),
        })],
      }));

      expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-not-watching'))
        .toBe('matter-bridge.labels.missing-more(names=Relay 20, Relay 21, Relay 22|count=2)');
    });
  });
});
