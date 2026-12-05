// @vitest-environment happy-dom
import type { MatterBridgeChosenForm, MatterBridgeEndpoint, MatterBridgePart } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { copyToClipboard } from '@/utils/clipboard';
import { makeFabric, makePart } from '../../fixtures';
import { factIn, factsIn, sectionOf } from '../../test-helpers';
import { PartDetails } from './part-details';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('@/utils/clipboard', () => ({ copyToClipboard: vi.fn() }));

const DIMMABLE = { variant: 'dimmable_light', device_type: { id: 0x0101, name: 'DimmableLight' } };
const ON_OFF = { variant: 'light', device_type: { id: 0x0100, name: 'OnOffLight' } };

const lamp = (matter: Partial<MatterBridgeEndpoint> = {}): MatterBridgePart => makePart(1, 1, {
  name: 'Lamp',
  matter: {
    form: DIMMABLE,
    model: 'Lamp',
    power: null,
    endpoint: 3,
    forms: [{ ...DIMMABLE, auto: true, uncarried: [] }, { ...ON_OFF, auto: false, uncarried: ['brightness'] }],
    chosen: null,
    ...matter,
  },
});

const showDetails = (part: MatterBridgePart, props: Partial<Parameters<typeof PartDetails>[0]> = {}) => {
  const onChooseForm = vi.fn();
  render(
    <PartDetails
      part={part}
      fabrics={[makeFabric(1, 'Yandex')]}
      onOpenInConfigurator={vi.fn()}
      onChooseForm={onChooseForm}
      {...props}
    />,
  );
  return onChooseForm;
};

const given = () => sectionOf('matter-bridge.labels.section-given');
const change = () => within(given()).getByRole('button', { name: 'matter-bridge.buttons.form-change' });
const option = (name: RegExp) => within(given()).getByRole('button', { name });

describe('PartDetails, the Matter type of a part', () => {
  it.each([
    { title: 'a part of one form', part: lamp({ forms: [{ ...DIMMABLE, auto: true, uncarried: [] }] }), props: {} },
    { title: 'a page that cannot change it', part: lamp(), props: { onChooseForm: undefined } },
  ])('offers no change for $title', ({ part, props }) => {
    showDetails(part, props);

    expect(within(given()).queryByRole('button')).toBeNull();
    expect(factIn(given(), 'matter-bridge.labels.fact-matter-type')).toBe('DimmableLight (0x0101)');
  });

  it('opens the forms under the facts, the warning before them, the one the bridge takes picked', () => {
    showDetails(lamp());

    fireEvent.click(change());

    const list = within(given()).getAllByRole('listitem').map((item) => item.textContent);
    expect(list).toEqual([
      'matter-bridge.labels.form-auto(type=DimmableLight (0x0101))',
      'OnOffLight (0x0100)matter-bridge.labels.form-uncarried(roles=configurator.roles.brightness)',
    ]);
    expect(within(given()).getByText('matter-bridge.labels.form-warning')).toBeTruthy();
    expect(option(/form-auto/).getAttribute('aria-pressed')).toBe('true');
    expect(within(given()).getByRole('button', { name: 'matter-bridge.buttons.form-close' })
      .getAttribute('aria-expanded')).toBe('true');
  });

  it('chooses a form on a click, and sends nothing for the one already picked', () => {
    const onChooseForm = showDetails(lamp({ form: ON_OFF, chosen: { variant: 'light', fits: true } }));
    fireEvent.click(change());

    fireEvent.click(option(/OnOffLight/));
    fireEvent.click(option(/form-auto/));

    expect(onChooseForm.mock.calls).toEqual([[null]]);
    expect(option(/OnOffLight/).getAttribute('aria-pressed')).toBe('true');
  });

  it('holds the forms while the part is built anew, and says a refusal under them', () => {
    showDetails(lamp(), { isChoosingForm: true, hasFormFailed: true });
    fireEvent.click(change());

    expect([option(/form-auto/), option(/OnOffLight/)].map((button) => button.hasAttribute('disabled')))
      .toEqual([true, true]);
    expect(within(given()).getByText('matter-bridge.labels.form-failed')).toBeTruthy();
  });

  it.each([
    { code: 'form_unfit' as const },
    { code: 'form_foreign' as const },
  ])('says grey why a form chosen is not taken: $code', ({ code }) => {
    const chosen: MatterBridgeChosenForm = { variant: 'color_light', fits: false, code };
    showDetails(lamp({ chosen }));

    expect(factsIn(given()).slice(0, 2)).toEqual([
      ['matter-bridge.labels.fact-matter-type', 'DimmableLight (0x0101)matter-bridge.buttons.form-change'],
      ['matter-bridge.labels.fact-matter-chosen', `matter-bridge.labels.reason-${code}`],
    ]);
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
