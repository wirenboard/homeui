// @vitest-environment happy-dom
import type { MatterFabric } from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import {
  keyOf, makeBareController, makeCommand, makeController, makeFabric, makePart, shortIdOf, tailOf,
} from '../fixtures';
import {
  buttonState, commandsIn, factIn, lineOf, sectionOf,
} from '../test-helpers';
import type { FabricDetailsProps } from '../types';
import { FabricDetails } from './fabric-details';

// The sections of the details of a fabric, but its controllers: fabric-details.controllers.test.tsx.
// The words of the page show what they were given, so a test sees what a sentence says.
vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const showDetails = (fabric: MatterFabric, props: Partial<FabricDetailsProps> = {}) => render(
  <FabricDetails fabric={fabric} now={NOW} isChecking={false} hasCheckFailed={false} onCheck={vi.fn()} {...props} />,
);

describe('FabricDetails, its sections', () => {
  it('says the short facts of a fabric first and its controllers last', () => {
    showDetails(makeFabric(2, 'Aqara', { controllers: [makeController(), makeBareController()] }));

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual([
      'matter-bridge.labels.section-pairing', 'matter-bridge.labels.section-commands',
      'matter-bridge.labels.section-status',
      'matter-bridge.labels.controllers',
    ]);
  });

  it('says only the pairing when the bridge gathered no facts', () => {
    // PairedApps#factsOf of the bridge answers {} when they cannot be worked out.
    showDetails(makeFabric(2, 'Aqara', { link: undefined, controllers: undefined, commands: undefined }));

    expect(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent))
      .toEqual(['matter-bridge.labels.section-pairing']);
    expect(buttonState('matter-bridge.buttons.check-link')).toBe('absent');
  });
});

describe('FabricDetails, the pairing', () => {
  // Noon UTC on 15 January 2027 and the day after: the same dates in the time zones from -11 to +11.
  const NOON = NOW + 4 * 60 * MINUTE;
  const NEXT_NOON = NOON + 24 * 60 * MINUTE;

  const pairingFact = (fact: string) => factIn(sectionOf('matter-bridge.labels.section-pairing'), fact);

  it.each([
    ['with its number', 'Apple Home', 'Apple Home (0x1349)'],
    ['by its number alone', null, '0x1349'],
  ])('says the vendor %s', (_how, vendorName, said) => {
    showDetails(makeFabric(2, 'Aqara', { vendor_name: vendorName, vendor_id: 0x1349 }));

    expect(pairingFact('matter-bridge.labels.fact-vendor')).toBe(said);
  });

  it.each([
    ['through this page', { by: 'page' }, 'matter-bridge.labels.via-page'],
    [
      'through another app',
      { by: 'app', vendor_id: 0x1349, vendor_name: 'Apple Home' },
      'matter-bridge.labels.via-app(vendor=Apple Home)',
    ],
    ['before the bridge remembers', undefined, 'matter-bridge.labels.via-unknown'],
  ] as const)('says the fabric was paired %s', (_how, pairedVia, said) => {
    showDetails(makeFabric(2, 'Aqara', { paired_via: pairedVia }));

    expect(pairingFact('matter-bridge.labels.fact-paired-via')).toBe(said);
  });

  it.each([
    ['with an end', NEXT_NOON, 'matter-bridge.labels.certificate-until(from=15/01/2027|date=16/01/2027)'],
    ['with no end', null, 'matter-bridge.labels.certificate-forever(from=15/01/2027)'],
  ])('says the certificate %s', (_how, validUntil, said) => {
    showDetails(makeFabric(2, 'Aqara', { certificate: { valid_from: NOON, valid_until: validUntil } }));

    expect(pairingFact('matter-bridge.labels.fact-certificate')).toBe(said);
  });

  it('has no line of the certificate when there is none', () => {
    showDetails(makeFabric(2, 'Aqara', { certificate: undefined }));

    expect(pairingFact('matter-bridge.labels.fact-certificate')).toBeUndefined();
  });

  it('says the label of the app that a label typed here replaced', () => {
    showDetails(makeFabric(2, 'Aqara', {
      label: { source: 'local', text: 'Hall', replaced: { source: 'admin', text: 'Home Assistant' } },
    }));

    expect(pairingFact('matter-bridge.labels.fact-app-label')).toBe('Home Assistant');
  });
});

describe('FabricDetails, the commands', () => {
  it('says under the commands that there were none since the start', () => {
    showDetails(makeFabric(2, 'Aqara', { commands: undefined }));

    expect(sectionOf('matter-bridge.labels.section-commands')).toHaveTextContent('matter-bridge.labels.commands-none');
  });

  it('says under the commands that it shows all of them', () => {
    showDetails(makeFabric(2, 'Aqara', {
      commands: {
        count: 1, last_at: NOW, last_part: keyOf(11, 1), recent: [makeCommand()],
      },
    }));

    expect(sectionOf('matter-bridge.labels.section-commands'))
      .toHaveTextContent('matter-bridge.labels.commands-total(count=1|shown=1)');
  });

  it('says how many there were in all when it shows fewer', () => {
    showDetails(makeFabric(2, 'Aqara', {
      commands: {
        count: 9, last_at: NOW, last_part: keyOf(11, 1), recent: [makeCommand()],
      },
    }));

    expect(sectionOf('matter-bridge.labels.section-commands'))
      .toHaveTextContent('matter-bridge.labels.commands-total-more(count=9|shown=1)');
  });

  // Two of them in one second: the list still shows both.
  it('lists each command as what was asked and who sent it', () => {
    showDetails(makeFabric(2, 'Aqara', {
      commands: {
        count: 3,
        last_at: NOW,
        last_part: keyOf(11, 1),
        recent: [
          makeCommand({
            at: NOW,
            name: 'Hall socket',
            action: 'on',
            asked: [{ role: 'on_off', value: '1' }],
            from: { name: 'hub.local', address: 'fd00::7' },
          }),
          makeCommand({
            at: NOW,
            name: 'Hall socket',
            action: null,
            asked: [{ role: 'brightness', value: '40' }],
            from: { name: null, address: 'fd00::7' },
          }),
          makeCommand({
            name: 'Hall socket',
            action: 'off',
            asked: [{ role: 'on_off', value: '0' }],
            from: { name: null, address: null },
          }),
        ],
      },
    }));

    expect(commandsIn(sectionOf('matter-bridge.labels.section-commands'))).toEqual([
      ['matter-bridge.labels.command(part=Hall socket|asked=matter-bridge.labels.asked-on)',
        'matter-bridge.labels.command-from(controller=hub.local)'],
      ['matter-bridge.labels.command(part=Hall socket|asked=brightness: 40)',
        'matter-bridge.labels.command-from(controller=fd00::7)'],
      ['matter-bridge.labels.command(part=Hall socket|asked=matter-bridge.labels.asked-off)',
        'matter-bridge.labels.controller-nameless'],
    ]);
  });

  it('names a part as its row does, in commands and not watching', () => {
    // A part of a device with no name: the bridge says it in English, its row in the words of the page.
    const part = makePart(15, 2, {
      name: `Device ${tailOf(15)} 2`, derived: true, device: { name: `Device ${tailOf(15)}`, derived: true },
    });
    showDetails(makeFabric(2, 'Aqara', {
      commands: {
        count: 1,
        last_at: NOW,
        last_part: part.key,
        recent: [makeCommand({ part: part.key, name: part.name, action: 'on' })],
      },
      controllers: [makeController({
        watching: {
          kind: 'some', of: 2, followed: [keyOf(10, 1)], missing: [part.key], missing_names: [part.name],
        },
      })],
    }), { parts: [part] });

    const said = `matter-bridge.labels.device-unnamed(tail=${tailOf(15)}) 2`;
    expect(commandsIn(sectionOf('matter-bridge.labels.section-commands'))).toEqual([
      [`matter-bridge.labels.command(part=${said}|asked=matter-bridge.labels.asked-on)`, expect.anything()],
    ]);
    expect(factIn(sectionOf('matter-bridge.labels.controller'), 'matter-bridge.labels.fact-not-watching')).toBe(said);
  });

  it('names a part gone from the list by the bridge name', () => {
    const gone = `#${shortIdOf(99, 1)}`;
    showDetails(makeFabric(2, 'Aqara', {
      commands: {
        count: 1,
        last_at: NOW,
        last_part: keyOf(99, 1),
        recent: [makeCommand({ part: keyOf(99, 1), name: gone, action: 'on' })],
      },
    }), { parts: [makePart(15, 2)] });

    expect(commandsIn(sectionOf('matter-bridge.labels.section-commands'))).toEqual([
      [`matter-bridge.labels.command(part=${gone}|asked=matter-bridge.labels.asked-on)`, expect.anything()],
    ]);
  });
});

describe('FabricDetails, the status', () => {
  // A check of the link, made a minute ago: in the network, not answering, a subscription dropped.
  const CHECKED = {
    checked_at: NOW - MINUTE, summary: { in_network: 'yes', answers_bridge: 'no', holds_subscriptions: 'dropped' },
  } as const;

  it.each([
    ['the last activity', { heard_at: NOW - 5 * MINUTE }, 'heard', '5 minutes ago'],
    ['no activity known with no connection', { heard_at: undefined }, 'heard', 'matter-bridge.labels.heard-unknown'],
    ['when the link was checked', { link: CHECKED }, 'checked', '1 minute ago'],
    ['that the app is in the network', { link: CHECKED }, 'in-network', 'matter-bridge.labels.reply-yes'],
    ['that the app does not answer the bridge', { link: CHECKED }, 'answers-bridge', 'matter-bridge.labels.reply-no'],
    [
      'that the app dropped a subscription', { link: CHECKED }, 'holds-subscriptions',
      'matter-bridge.labels.reply-dropped',
    ],
    [
      'a question the bridge could not put',
      { link: { checked_at: NOW - MINUTE, summary: {} } },
      'in-network',
      'matter-bridge.labels.reply-unknown',
    ],
  ] as const)('says %s', (_what, over, fact, said) => {
    showDetails(makeFabric(2, 'Aqara', over));

    expect(factIn(sectionOf('matter-bridge.labels.section-status'), `matter-bridge.labels.fact-${fact}`)).toBe(said);
  });

  it('offers a check before any was made, and says what it does', () => {
    showDetails(makeFabric(2, 'Aqara'));

    expect(buttonState('matter-bridge.buttons.check-link')).toBe('enabled');
    expect(sectionOf('matter-bridge.labels.section-status')).toHaveTextContent('matter-bridge.labels.check-hint');
    expect(factIn(sectionOf('matter-bridge.labels.section-status'), 'matter-bridge.labels.fact-checked'))
      .toBeUndefined();
  });

  it('locks the check while it runs and says how long it takes', () => {
    showDetails(makeFabric(2, 'Aqara'), { isChecking: true });

    expect(buttonState('matter-bridge.buttons.check-link')).toBe('disabled');
    expect(sectionOf('matter-bridge.labels.section-status')).toHaveTextContent('matter-bridge.labels.check-running');
  });

  it('marks only an advice about a row line with the triangle', () => {
    showDetails(makeFabric(2, 'Aqara', {
      advice: [
        { code: 'forgot', line: 'link', text: { ru: 'Совет о связи', en: 'Advice on the link' } },
        { code: 'quiet', text: { ru: 'Просто слова', en: 'Plain words' } },
      ],
    }));

    expect([lineOf('Advice on the link'), lineOf('Plain words')]).toEqual(['problem', 'plain']);
  });
});
