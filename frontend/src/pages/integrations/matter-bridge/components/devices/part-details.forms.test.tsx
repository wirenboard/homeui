// @vitest-environment happy-dom
import type { MatterBridgeChosenForm, MatterBridgeEndpoint, MatterBridgePart } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeFabric, makePart } from '../../fixtures';
import { factIn, factsIn, sectionOf } from '../../test-helpers';
import { PartDetails } from './part-details';
import type { PartDetailsProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const DIMMABLE = { variant: 'dimmable_light', device_type: { id: 0x0101, name: 'DimmableLight' } };
const ON_OFF = { variant: 'light', device_type: { id: 0x0100, name: 'OnOffLight' } };
const BOTH = [{ ...DIMMABLE, auto: true, uncarried: [] }, { ...ON_OFF, auto: false, uncarried: ['brightness'] }];

const lamp = (matter: Partial<MatterBridgeEndpoint> = {}): MatterBridgePart => makePart(1, 1, {
  name: 'Lamp',
  matter: {
    form: DIMMABLE, model: 'Lamp', power: null, endpoint: 3, forms: BOTH, chosen: null, ...matter,
  },
});

const detailsOf = (part: MatterBridgePart, props: Partial<PartDetailsProps> = {}, onChooseForm = vi.fn()) => (
  <PartDetails
    part={part}
    fabrics={[makeFabric(1, 'Yandex')]}
    onOpenInConfigurator={vi.fn()}
    onChooseForm={onChooseForm}
    {...props}
  />
);

const showDetails = (part: MatterBridgePart, props: Partial<PartDetailsProps> = {}) => {
  const onChooseForm = vi.fn();
  const view = render(detailsOf(part, props, onChooseForm));
  return { onChooseForm, view };
};

const given = () => sectionOf('matter-bridge.labels.section-given');
const change = () => within(given()).getByRole('button', { name: 'matter-bridge.buttons.form-change' });
const option = (name: RegExp) => within(given()).getByRole('radio', { name });
const checked = () => within(given()).getAllByRole('radio')
  .filter((radio) => radio.getAttribute('aria-checked') === 'true')
  .map((radio) => radio.firstChild.textContent);

describe('PartDetails, the Matter type of a part', () => {
  it.each([
    { title: 'a part of one form and no choice', part: lamp({ forms: [BOTH[0]] }), props: {} },
    { title: 'a page that cannot change it', part: lamp(), props: { onChooseForm: undefined } },
  ])('offers no change for $title', ({ part, props }) => {
    showDetails(part, props);

    expect(within(given()).queryByRole('button')).toBeNull();
    expect(factIn(given(), 'matter-bridge.labels.fact-matter-type')).toBe('DimmableLight (0x0101)');
  });

  it('opens the forms under the facts, the warning before them, "automatically" checked', () => {
    showDetails(lamp());

    fireEvent.click(change());

    expect(within(given()).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'matter-bridge.labels.form-auto(type=DimmableLight (0x0101))matter-bridge.labels.form-auto-note',
      'DimmableLight (0x0101)matter-bridge.labels.form-kept',
      'OnOffLight (0x0100)matter-bridge.labels.form-uncarried(roles=configurator.roles.brightness)',
    ]);
    expect(within(given()).getByText('matter-bridge.labels.form-warning')).toBeTruthy();
    expect(checked()).toEqual(['matter-bridge.labels.form-auto(type=DimmableLight (0x0101))']);
    expect(within(given()).getByRole('button', { name: 'matter-bridge.buttons.form-close' })
      .getAttribute('aria-expanded')).toBe('true');
  });

  it('chooses a form on a click, and sends nothing for the one already checked', () => {
    const { onChooseForm } = showDetails(lamp({ form: ON_OFF, chosen: { variant: 'light', fits: true } }));
    fireEvent.click(change());

    fireEvent.click(option(/OnOffLight/));
    fireEvent.click(option(/form-auto\(/));

    expect(onChooseForm.mock.calls).toEqual([[null]]);
    expect(checked()).toEqual(['OnOffLight (0x0100)']);
  });

  it('pins the form the bridge takes now, apart from "automatically"', () => {
    const { onChooseForm } = showDetails(lamp());
    fireEvent.click(change());

    fireEvent.click(option(/^DimmableLight/));

    expect(onChooseForm.mock.calls).toEqual([['dimmable_light']]);
  });

  it('gives back a choice the bridge does not take, even for a part of one form', () => {
    const chosen: MatterBridgeChosenForm = {
      variant: 'dimmable_light', device_type: DIMMABLE.device_type, fits: false, code: 'form_unfit',
    };
    const { onChooseForm } = showDetails(lamp({
      form: ON_OFF, forms: [{ ...ON_OFF, auto: true, uncarried: [] }], chosen,
    }));
    fireEvent.click(change());

    expect(checked()).toEqual([]);
    fireEvent.click(option(/form-auto\(/));

    expect(onChooseForm.mock.calls).toEqual([[null]]);
  });

  it('holds the forms while the part is built anew, and says a refusal with the list closed', () => {
    showDetails(lamp(), { isChoosingForm: true, hasFormFailed: true });

    expect(within(given()).getByText('matter-bridge.labels.form-failed')).toBeTruthy();
    fireEvent.click(change());
    expect(within(given()).getAllByRole('radio').map((radio) => radio.hasAttribute('disabled')))
      .toEqual([true, true, true]);
  });

  it('keeps the list open through a moment with no Matter side of the part', () => {
    const { view } = showDetails(lamp());
    fireEvent.click(change());

    view.rerender(detailsOf({ ...lamp(), exposed: false, matter: null }));
    view.rerender(detailsOf(lamp({ form: ON_OFF, chosen: { variant: 'light', fits: true } })));

    expect(checked()).toEqual(['OnOffLight (0x0100)']);
  });

  it.each([
    { code: 'form_unfit' as const, type: DIMMABLE.device_type, text: 'DimmableLight (0x0101), ' },
    { code: 'form_foreign' as const, type: undefined, text: '' },
  ])('says quietly which form chosen is not taken and why: $code', ({ code, type, text }) => {
    showDetails(lamp({
      chosen: {
        variant: 'color_light', ...(type ? { device_type: type } : {}), fits: false, code,
      },
    }));

    expect(factsIn(given()).slice(0, 2)).toEqual([
      ['matter-bridge.labels.fact-matter-type', 'DimmableLight (0x0101)matter-bridge.buttons.form-change'],
      ['matter-bridge.labels.fact-matter-chosen', `${text}matter-bridge.labels.reason-${code}`],
    ]);
  });

  it('says "unknown" for the type of a bridge that does not tell it', () => {
    showDetails(lamp({ form: undefined, forms: undefined, chosen: undefined }));

    expect(factIn(given(), 'matter-bridge.labels.fact-matter-type')).toBe('matter-bridge.labels.unknown');
  });

  it('copies the type without the button and the forms', () => {
    showDetails(lamp());
    fireEvent.click(change());

    fireEvent.click(screen.getByRole('button', { name: 'matter-bridge.buttons.copy' }));

    const text = vi.mocked(copyToClipboard).mock.calls[0][0] as string;
    expect(text).toContain('matter-bridge.labels.fact-matter-type: DimmableLight (0x0101)\n');
    expect(text).not.toMatch(/form-change|form-close|form-warning|form-auto|OnOffLight/);
  });
});
