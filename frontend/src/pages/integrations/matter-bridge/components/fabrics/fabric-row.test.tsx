// @vitest-environment happy-dom
import type {
  MatterBridgeAdvice, MatterBridgeLinkKind, MatterBridgeOutcome,
} from '@/stores/matter-bridge';
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { render, screen } from '@/test/render';
import { makeFabric, makeOverview, YANDEX } from '../../fixtures';
import { lineOf } from '../../test-helpers';
import { FabricName, FabricParts, FabricStatus } from './fabric-row';

describe('FabricStatus', () => {
  const link = (status: MatterBridgeOutcome, kind: MatterBridgeLinkKind) => (
    { link: { status, kind, since: NOW - MINUTE } }
  );

  it.each([
    { over: {}, text: 'matter-bridge.labels.status-online', tag: 'tag-success' },
    { over: link('error', 'left'), text: 'matter-bridge.labels.status-left', tag: 'tag-warn' },
    { over: link('off', 'quiet'), text: 'matter-bridge.labels.status-quiet', tag: 'tag-gray' },
  ] as const)('shows $text as a $tag chip', ({ over, text, tag }) => {
    render(<FabricStatus fabric={makeFabric(2, 'Aqara', { overview: makeOverview(over) })} now={NOW} />);

    expect(screen.getByText(text)).toHaveClass(tag);
  });

  // "Ago" by the clock of the controller, `now`, not of the browser.
  it('shows when the app was last active under the chip', () => {
    render(<FabricStatus fabric={makeFabric(2, 'Aqara', { heard_at: NOW - 5 * MINUTE })} now={NOW} />);

    expect(screen.getByText('matter-bridge.labels.active-ago')).toBeInTheDocument();
  });

  it('says the activity is unknown when the bridge has not heard the app', () => {
    render(<FabricStatus fabric={makeFabric(2, 'Aqara', { heard_at: null })} now={NOW} />);

    expect(screen.getByText('matter-bridge.labels.active-unknown')).toBeInTheDocument();
  });
});

describe('FabricParts', () => {
  const PASSED_BY = { parts: { status: 'error', missing: 1, of: 2 } } as const;

  it('shows the parts an app passes by as a problem line', () => {
    render(<FabricParts fabric={makeFabric(2, 'Yandex', { overview: makeOverview(PASSED_BY) })} now={NOW} />);

    expect(lineOf('matter-bridge.labels.parts-missing')).toBe('problem');
  });

  // An app that passes no part by, or subscribes with no endpoint named, says nothing of the parts.
  it('shows nothing when the bridge has no warning about the parts', () => {
    const { container } = render(<FabricParts fabric={makeFabric(2, 'Aqara')} now={NOW} />);

    expect(container).toBeEmptyDOMElement();
  });

  describe('with an advice', () => {
    const ADVICE: MatterBridgeAdvice = { code: 'reconnect', text: { ru: 'Переподключите', en: 'Reconnect it' } };
    const fabricWith = (advice: MatterBridgeAdvice[]) => makeFabric(2, 'Yandex', {
      advice, overview: makeOverview(PASSED_BY),
    });

    it('shows the advice button next to the warning about the parts', () => {
      render(<FabricParts fabric={fabricWith([{ ...ADVICE, line: 'parts' }])} now={NOW} />);

      expect(screen.getByRole('button', { name: 'matter-bridge.buttons.advice' })).toBeInTheDocument();
    });

    it('shows no advice button where there is no warning about the parts', () => {
      render(<FabricParts fabric={makeFabric(2, 'Aqara', { advice: [{ ...ADVICE, line: 'parts' }] })} now={NOW} />);

      expect(screen.queryByRole('button', { name: 'matter-bridge.buttons.advice' })).not.toBeInTheDocument();
    });

    // An advice about another line, or about no line, belongs elsewhere.
    it.each([
      { advice: [] },
      { advice: [{ ...ADVICE, line: 'link' as const }] },
      { advice: [ADVICE] },
    ])('shows no advice button for $advice', ({ advice }) => {
      render(<FabricParts fabric={fabricWith(advice)} now={NOW} />);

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
