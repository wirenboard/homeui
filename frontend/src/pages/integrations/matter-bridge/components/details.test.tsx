// @vitest-environment happy-dom
import { MINUTE, NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { keyOf, makeCommand, makeFabric } from '../fixtures';
import { Details, Section } from './details';
import { FabricDetails } from './fabric-details';

// The details of a row and their copy as text, which goes to support as the page says it.
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

describe('Details, the copy of what a row says', () => {
  it('copies the details as text: row name, sections after blank lines, facts', () => {
    // Local time, so the second of the command is the same in any time zone.
    const AT = new Date(2027, 0, 15, 14, 5, 30).getTime();
    render(
      <FabricDetails
        fabric={makeFabric(2, 'Aqara', {
          vendor_name: 'Aqara Home',
          vendor_id: 0x115F,
          heard_at: NOW - MINUTE,
          paired_via: { by: 'page' },
          link: {},
          controllers: [],
          advice: [{ code: 'quiet', text: { ru: 'Привяжите мост заново.', en: 'Pair the bridge anew.' } }],
          commands: { count: 1, last_at: AT, last_part: keyOf(11, 1), recent: [makeCommand({ at: AT })] },
        })}
        now={NOW}
        isChecking={false}
        hasCheckFailed={false}
        onCheck={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(copyToClipboard).toHaveBeenCalledWith([
      // The name of the row first: nothing else in the details says whose they are.
      'Aqara',
      '',
      'matter-bridge.labels.section-pairing',
      'matter-bridge.labels.fact-vendor: Aqara Home (0x115F)',
      'matter-bridge.labels.fact-paired-via: matter-bridge.labels.via-page',
      '',
      'matter-bridge.labels.section-commands',
      // A remark under a value is the same fact, in brackets.
      '15/01/2027, 14:05:30: matter-bridge.labels.command (matter-bridge.labels.command-from)',
      'matter-bridge.labels.commands-total',
      '',
      'matter-bridge.labels.section-status',
      'matter-bridge.labels.fact-heard: 1 minute ago',
      'Pair the bridge anew.',
      // The button of the check and its hint are controls of the page, not what the row says.
      '',
      'matter-bridge.labels.controller',
      'matter-bridge.labels.controllers-none',
    ].join('\n'));
  });

  it('says "copied" on the button and to a screen reader', () => {
    render(
      <Details title="Kitchen socket">
        <Section title="Pairing">text</Section>
      </Details>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    expect(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }))
      .toHaveAttribute('title', 'matter-bridge.buttons.copied');
    expect(screen.getByRole('status')).toHaveTextContent('matter-bridge.labels.copied');
  });

  it('keeps the footer the card gave the details', () => {
    render(
      <Details title="Kitchen socket" footer={<button type="button">a way out</button>}>
        <Section title="Pairing">text</Section>
      </Details>,
    );

    expect(screen.getByRole('button', { name: 'a way out' })).toBeInTheDocument();
  });
});
