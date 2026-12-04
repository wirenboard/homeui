// @vitest-environment happy-dom
import type {
  MatterBridgeAdvice, MatterBridgeFollowsKind, MatterBridgeLinkWord, MatterBridgeOutcome,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { makeFabric, makeOverview, YANDEX } from '../../fixtures';
import { lineOf } from '../../test-helpers';
import { FabricLines, FabricName } from './fabric-row';

describe('FabricLines', () => {
  it('shows a well fabric in three lines, two named, each with a sign place, no tick', () => {
    render(<FabricLines fabric={makeFabric(2, 'Aqara')} now={NOW} />);

    expect(screen.getByText('matter-bridge.labels.line-parts')).toBeInTheDocument();
    expect(screen.getByText('matter-bridge.labels.line-commands')).toBeInTheDocument();
    expect(screen.queryByText('matter-bridge.labels.line-link')).not.toBeInTheDocument();
    expect([...document.querySelectorAll('.matterBridge-line')]
      .map((line) => line.querySelectorAll(':scope > .matterBridge-sign').length)).toEqual([1, 1, 1]);
    expect(document.querySelector('svg')).toBeNull();
  });

  const link = (status: MatterBridgeOutcome, word: MatterBridgeLinkWord) => (
    { link: { status, word, since: NOW - MINUTE } }
  );
  const parts = (status: MatterBridgeOutcome, kind: MatterBridgeFollowsKind) => (
    { parts: { status, kind, followed: 1, of: 2 } }
  );

  it.each([
    { over: {}, text: 'matter-bridge.labels.status-online', drawn: 'plain' },
    { over: link('error', 'left'), text: '— matter-bridge.labels.status-left', drawn: 'problem' },
    { over: link('off', 'quiet'), text: 'matter-bridge.labels.status-quiet', drawn: 'quiet' },
    { over: parts('error', 'some'), text: '— matter-bridge.labels.follows-some', drawn: 'problem' },
    { over: parts('off', 'nothing'), text: 'matter-bridge.labels.follows-nothing', drawn: 'quiet' },
    // "Ago" by the clock of the controller, `now`, not of the browser.
    { over: { commands: { status: 'ok', last_at: NOW - 5 * MINUTE } }, text: '5 minutes ago', drawn: 'plain' },
    { over: {}, text: 'matter-bridge.labels.commands-never', drawn: 'quiet' },
  ] as const)('shows $text as a $drawn line', ({ over, text, drawn }) => {
    render(<FabricLines fabric={makeFabric(2, 'Aqara', { overview: makeOverview(over) })} now={NOW} />);

    expect(lineOf(text)).toBe(drawn);
  });

  describe('with an advice', () => {
    const ADVICE: MatterBridgeAdvice = { code: 'reconnect', text: { ru: 'Переподключите', en: 'Reconnect it' } };

    it('shows the advice button in the line the advice is about alone', () => {
      render(<FabricLines fabric={makeFabric(2, 'Aqara', { advice: [{ ...ADVICE, line: 'parts' }] })} now={NOW} />);

      expect(screen.getByRole('button', { name: 'matter-bridge.buttons.advice' }).closest('li'))
        .toHaveTextContent('matter-bridge.labels.line-parts');
    });

    it('shows no advice button while there is no advice', () => {
      render(<FabricLines fabric={makeFabric(2, 'Aqara', { advice: [] })} now={NOW} />);

      expect(screen.queryByRole('button', { name: 'matter-bridge.buttons.advice' })).not.toBeInTheDocument();
    });

    // An advice about no line belongs to the details alone.
    it('shows no advice button for an advice about no line', () => {
      render(<FabricLines fabric={makeFabric(2, 'Aqara', { advice: [ADVICE] })} now={NOW} />);

      expect(screen.queryByRole('button', { name: 'matter-bridge.buttons.advice' })).not.toBeInTheDocument();
    });
  });
});

describe('FabricName', () => {
  it.each([
    { over: { label: { source: 'vendor', text: 'Yandex' } }, vendor: 'Yandex' },
    { over: { vendor_name: null }, vendor: '0x132F' },
  ] as const)('shows the vendor $vendor under the name of a fabric', ({ over, vendor }) => {
    render(<FabricName fabric={makeFabric(14, 'Home', { vendor_id: YANDEX, vendor_name: 'Yandex', ...over })} />);

    expect(screen.getByText(vendor)).toBeInTheDocument();
  });
});
