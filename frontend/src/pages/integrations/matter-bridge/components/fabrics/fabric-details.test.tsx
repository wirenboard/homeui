// @vitest-environment happy-dom
import { roleLabel } from '@/pages/integrations/device-configurator/utils';
import type { MatterBridgeFabric } from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen, within } from '@/test/render';
import {
  keyOf, makeBareController, makeCommand, makeController, makeFabric, makePart, makeReading, tailOf,
  watchingExplicit,
} from '../../fixtures';
import {
  buttonState, factIn, factsIn, sectionOf,
} from '../../test-helpers';
import { FabricDetails } from './fabric-details';
import type { FabricDetailsProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const showDetails = (fabric: MatterBridgeFabric, props: Partial<FabricDetailsProps> = {}) => render(
  <FabricDetails fabric={fabric} now={NOW} isChecking={false} onCheck={vi.fn()} {...props} />,
);
const headings = () => screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent);

const commandsIn = (scope: HTMLElement) => within(scope).getAllByRole('definition')
  .map((command) => [...command.querySelectorAll('.matterBridge-detailsCommand > span:not([hidden])')]
    .map((line) => line.textContent));

describe('FabricDetails', () => {
  it('shows four sections with the controllers last', () => {
    showDetails(makeFabric(2, 'Aqara', { controllers: [makeController(), makeBareController()] }));

    expect(headings()).toEqual([
      'matter-bridge.labels.section-pairing', 'matter-bridge.labels.section-commands',
      'matter-bridge.labels.section-status', 'matter-bridge.labels.controllers',
    ]);
    expect(sectionOf('matter-bridge.labels.controllers')).toHaveTextContent('matter-bridge.labels.controllers-about');
  });

  it('shows that no controller was seen when there is none', () => {
    showDetails(makeFabric(2, 'Aqara', { controllers: [] }));

    expect(headings()).toEqual([
      'matter-bridge.labels.section-pairing', 'matter-bridge.labels.section-commands',
      'matter-bridge.labels.section-status', 'matter-bridge.labels.controller',
    ]);
    expect(sectionOf('matter-bridge.labels.controller')).toHaveTextContent('matter-bridge.labels.controllers-none');
    expect(sectionOf('matter-bridge.labels.controller').querySelectorAll('h5')).toHaveLength(0);
  });

  it('shows only the pairing and no check when the bridge gathered no facts', () => {
    showDetails(makeFabric(2, 'Aqara', { link: undefined, controllers: undefined, commands: undefined }));

    expect(headings()).toEqual(['matter-bridge.labels.section-pairing']);
    expect(buttonState('matter-bridge.buttons.check-link')).toBe('absent');
  });

  describe('the pairing', () => {
    // Noon UTC on 15 January 2027 and the day after: the same dates in the time zones from -11 to +11.
    const NOON = NOW + 4 * 60 * MINUTE;
    const NEXT_NOON = NOON + 24 * 60 * MINUTE;

    const pairingFacts = () => factsIn(sectionOf('matter-bridge.labels.section-pairing'));

    it('shows the vendor with its id, pairing from the page and the dates of the certificate', () => {
      showDetails(makeFabric(2, 'Aqara', {
        vendor_name: 'Apple Home',
        vendor_id: 0x1349,
        paired_via: { by: 'page' },
        certificate: { valid_from: NOON, valid_until: NEXT_NOON },
      }));

      expect(pairingFacts()).toEqual([
        ['matter-bridge.labels.fact-vendor', 'Apple Home (0x1349)'],
        ['matter-bridge.labels.fact-paired-via', 'matter-bridge.labels.via-page'],
        [
          'matter-bridge.labels.fact-certificate',
          'matter-bridge.labels.certificate-until(from=15/01/2027|date=16/01/2027)',
        ],
      ]);
    });

    it('shows an unknown vendor as unknown with its id, the label an app gave and the app that paired it', () => {
      showDetails(makeFabric(2, 'Aqara', {
        vendor_name: null,
        vendor_id: 0x1349,
        label: { source: 'local', text: 'Hall', replaced: { source: 'admin', text: 'Home Assistant' } },
        paired_via: { by: 'app', vendor_id: 0x1349, vendor_name: 'Apple Home' },
        certificate: { valid_from: NOON, valid_until: null },
      }));

      expect(pairingFacts()).toEqual([
        ['matter-bridge.labels.fact-vendor', 'matter-bridge.labels.unknown (0x1349)'],
        ['matter-bridge.labels.fact-app-label', 'Home Assistant'],
        ['matter-bridge.labels.fact-paired-via', 'matter-bridge.labels.via-app(vendor=Apple Home)'],
        ['matter-bridge.labels.fact-certificate', 'matter-bridge.labels.certificate-forever(from=15/01/2027)'],
      ]);
    });

    it('shows the way of pairing as unknown when the bridge did not say it', () => {
      showDetails(makeFabric(2, 'Aqara', {
        vendor_name: 'Aqara Home', vendor_id: 0x115F, paired_via: undefined, certificate: undefined,
      }));

      expect(pairingFacts()).toEqual([
        ['matter-bridge.labels.fact-vendor', 'Aqara Home (0x115F)'],
        ['matter-bridge.labels.fact-paired-via', 'matter-bridge.labels.via-unknown'],
      ]);
    });
  });

  describe('the commands', () => {
    it.each([
      { commands: undefined, note: 'commands-none' },
      { commands: { count: 1, recent: [makeCommand()] }, note: 'commands-total(count=1|shown=1)' },
      { commands: { count: 9, recent: [makeCommand()] }, note: 'commands-total-more(count=9|shown=1)' },
    ])('shows $note under the commands', ({ commands, note }) => {
      showDetails(makeFabric(2, 'Aqara', { commands }));

      expect(sectionOf('matter-bridge.labels.section-commands')).toHaveTextContent(`matter-bridge.labels.${note}`);
    });

    // No parts are exposed: each command goes by the name the bridge sent with it.
    it('shows each command as what was asked and who sent it, two in one second too', () => {
      showDetails(makeFabric(2, 'Aqara', {
        commands: {
          count: 3,
          recent: [
            makeCommand({ at: NOW }),
            makeCommand({
              at: NOW,
              action: null,
              asked: [{ role: 'brightness', value: '102', reading: makeReading(null, '40', '%') }],
              from: { name: null, address: 'fd00::7' },
            }),
            makeCommand({ action: 'off', from: { name: null, address: null } }),
          ],
        },
      }));

      expect(commandsIn(sectionOf('matter-bridge.labels.section-commands'))).toEqual([
        ['matter-bridge.labels.command(part=Hall socket|asked=matter-bridge.labels.asked-on)',
          'matter-bridge.labels.command-from(controller=hub.local)'],
        [`matter-bridge.labels.command(part=Hall socket|asked=${roleLabel('brightness')}: 40 units.%)`,
          'matter-bridge.labels.command-from(controller=fd00::7)'],
        ['matter-bridge.labels.command(part=Hall socket|asked=matter-bridge.labels.asked-off)',
          'matter-bridge.labels.controller-nameless'],
      ]);
    });

    it('shows a part as its row does, in a command and in what a controller misses', () => {
      // A part of a device with no name: the bridge says it in English, its row in the words of the page.
      const part = makePart(15, 2, {
        name: `Device ${tailOf(15)} 2`, derived: true, device: { name: `Device ${tailOf(15)}`, derived: true },
      });
      showDetails(makeFabric(2, 'Aqara', {
        commands: { count: 1, recent: [makeCommand({ part: part.key, name: part.name })] },
        controllers: [makeController({
          watching: watchingExplicit([keyOf(10, 1)], [part.key], [part.name]),
        })],
      }), { parts: [part] });

      const said = `matter-bridge.labels.device-unnamed(tail=${tailOf(15)}) 2`;
      expect(commandsIn(sectionOf('matter-bridge.labels.section-commands'))).toEqual([
        [`matter-bridge.labels.command(part=${said}|asked=matter-bridge.labels.asked-on)`, expect.anything()],
      ]);
      expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-not-watching')).toBe(said);
    });
  });

  describe('the status', () => {
    const CHECKED = {
      checked_at: NOW - MINUTE, summary: { in_network: 'yes', answers_bridge: 'no', holds_subscriptions: 'dropped' },
    } as const;

    it.each([
      { over: { heard_at: NOW - 5 * MINUTE }, fact: 'heard', said: '5 minutes ago' },
      { over: { heard_at: undefined }, fact: 'heard', said: 'matter-bridge.labels.heard-unknown' },
      { over: { link: CHECKED }, fact: 'checked', said: '1 minute ago' },
      { over: { link: CHECKED }, fact: 'in-network', said: 'matter-bridge.labels.reply-yes' },
      { over: { link: CHECKED }, fact: 'answers-bridge', said: 'matter-bridge.labels.reply-no' },
      { over: { link: CHECKED }, fact: 'holds-subscriptions', said: 'matter-bridge.labels.reply-dropped' },
      // A question the bridge could not put.
      {
        over: { link: { checked_at: NOW - MINUTE, summary: {} } },
        fact: 'in-network',
        said: 'matter-bridge.labels.reply-unknown',
      },
    ] as const)('shows $fact as $said', ({ over, fact, said }) => {
      showDetails(makeFabric(2, 'Aqara', over));

      expect(factIn(sectionOf('matter-bridge.labels.section-status'), `matter-bridge.labels.fact-${fact}`)).toBe(said);
    });

    it.each([
      { props: {}, button: 'enabled', note: 'check-hint' },
      { props: { isChecking: true }, button: 'disabled', note: 'check-hint' },
      { props: { isBridgeOffline: true }, button: 'absent', note: 'check-offline' },
    ])('shows the check button $button, the note $note and no time of a check', ({ props, button, note }) => {
      showDetails(makeFabric(2, 'Aqara'), props);

      expect(buttonState('matter-bridge.buttons.check-link')).toBe(button);
      expect(screen.getAllByText(/^matter-bridge\.labels\.check-/).map((line) => line.textContent))
        .toEqual([`matter-bridge.labels.${note}`]);
      expect(factIn(sectionOf('matter-bridge.labels.section-status'), 'matter-bridge.labels.fact-checked'))
        .toBeUndefined();
    });

    it('shows an advice about a line of the row as a small warning, any other as a small note', () => {
      showDetails(makeFabric(2, 'Aqara', {
        advice: [
          { code: 'forgot', line: 'link', text: { ru: 'Совет о связи', en: 'Advice on the link' } },
          { code: 'quiet', text: { ru: 'Просто слова', en: 'Plain words' } },
        ],
      }));

      expect(screen.getByText('Advice on the link').closest('.alertMessage-s')).toHaveClass('alertMessage-warn');
      expect(screen.getByText('Plain words').closest('.alertMessage-s')).toHaveClass('alertMessage-info');
    });
  });
});
