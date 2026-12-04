// @vitest-environment happy-dom
import type {
  MatterBridgeAdvice, MatterBridgeFollowsKind, MatterBridgeLinkWord, MatterBridgeOutcome,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { makeFabric, makeOverview, YANDEX } from '../fixtures';
import { adviceLines, lineOf, signPlaces } from '../test-helpers';
import { FabricLines, FabricName } from './fabric-row';

// The row of a fabric: its name and vendor, its status in the three lines the bridge gave it.

describe('FabricLines, the status of a fabric in three lines', () => {
  it('names the parts and commands lines, not the link line', () => {
    render(<FabricLines fabric={makeFabric(2, 'Aqara')} now={NOW} />);

    expect(screen.getByText('matter-bridge.labels.line-parts')).toBeInTheDocument();
    expect(screen.getByText('matter-bridge.labels.line-commands')).toBeInTheDocument();
    expect(screen.queryByText('matter-bridge.labels.line-link')).not.toBeInTheDocument();
  });

  it('keeps the sign place on a well line and draws no tick', () => {
    render(<FabricLines fabric={makeFabric(2, 'Aqara')} now={NOW} />);

    expect(signPlaces()).toEqual([true, true, true]);
    expect(document.querySelector('svg')).toBeNull();
  });

  // A line as the bridge marks it; `since` and the counts are what it sends with them.
  const link = (status: MatterBridgeOutcome, word: MatterBridgeLinkWord) => (
    { link: { status, word, since: NOW - MINUTE } }
  );
  const parts = (status: MatterBridgeOutcome, kind: MatterBridgeFollowsKind) => (
    { parts: { status, kind, followed: 1, of: 2 } }
  );

  it.each([
    ['an app on the line by its words alone', {}, 'matter-bridge.labels.status-online', 'plain'],
    ['an app that left', link('error', 'left'), '— matter-bridge.labels.status-left', 'problem'],
    ['an app that removed the bridge', link('error', 'removed'), '— matter-bridge.labels.status-removed', 'problem'],
    ['an app that forgot the bridge', link('error', 'forgot'), '— matter-bridge.labels.status-forgot', 'problem'],
    ['an app off the network', link('error', 'offline'), '— matter-bridge.labels.status-offline', 'problem'],
    ['an app silent a minute', link('off', 'quiet'), 'matter-bridge.labels.status-quiet', 'quiet'],
    ['an app away', link('off', 'away'), 'matter-bridge.labels.status-away', 'quiet'],
    ['an app following some parts', parts('error', 'some'), '— matter-bridge.labels.follows-some', 'problem'],
    ['an app following none', parts('error', 'none'), '— matter-bridge.labels.follows-none', 'problem'],
    ['an app given nothing to follow', parts('off', 'nothing'), 'matter-bridge.labels.follows-nothing', 'quiet'],
    ['an app following it is not known what', parts('off', 'unknown'), 'matter-bridge.labels.follows-unknown', 'quiet'],
    // "Ago" by the clock of the controller, `now`, not of the browser.
    ['a command 5 minutes ago', { commands: { status: 'ok', last_at: NOW - 5 * MINUTE } }, '5 minutes ago', 'plain'],
    ['no command yet', {}, 'matter-bridge.labels.commands-never', 'quiet'],
  ] as const)('draws %s as the bridge marked it', (_what, over, text, drawn) => {
    render(<FabricLines fabric={makeFabric(2, 'Aqara', { overview: makeOverview(over) })} now={NOW} />);

    expect(lineOf(text)).toBe(drawn);
  });

  describe('the button of an advice', () => {
    const ADVICE: MatterBridgeAdvice = { code: 'reconnect', text: { ru: 'Переподключите', en: 'Reconnect it' } };

    it.each([
      ['at the end of the line it is about', [{ ...ADVICE, line: 'parts' }], [false, true, false]],
      ['nowhere for a fabric advised nothing', [], [false, false, false]],
      ['nowhere for an advice of the details alone', [ADVICE], [false, false, false]],
    ] as const)('stands %s', (_where, advice, lines) => {
      render(<FabricLines fabric={makeFabric(2, 'Aqara', { advice: [...advice] })} now={NOW} />);

      expect(adviceLines()).toEqual(lines);
    });
  });
});

describe('FabricName, the name of a fabric and whose it is', () => {
  // The vendor stands under every name, by its number only when it has no name.
  it.each([
    ['a label from the app', {}, 'Yandex'],
    ['a label typed here', { label: { source: 'local', text: 'Hall' } }, 'Yandex'],
    ['a fabric named by its vendor', { label: { source: 'vendor', text: 'Yandex' } }, 'Yandex'],
    ['a fabric named by its number', { label: { source: 'none', text: null } }, 'Yandex'],
    ['a fabric with no label at all', { label: undefined }, 'Yandex'],
    ['a vendor with no name', { vendor_name: null }, '0x132F'],
  ] as const)('says the vendor under %s', (_what, over, vendor) => {
    render(<FabricName fabric={makeFabric(14, 'Home', { vendor_id: YANDEX, vendor_name: 'Yandex', ...over })} />);

    expect(screen.getByText(vendor)).toBeInTheDocument();
  });
});
