// @vitest-environment happy-dom
import type { MatterBridgeParts } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { makePart, makeParts } from '../../fixtures';
import { DevicesCard } from './devices-card';
import type { DevicesCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const DIMMABLE = { variant: 'dimmable_light', device_type: { id: 0x0101, name: 'DimmableLight' } };
const ON_OFF = { variant: 'light', device_type: { id: 0x0100, name: 'OnOffLight' } };
const forms = [{ ...DIMMABLE, auto: true, uncarried: [] }, { ...ON_OFF, auto: false, uncarried: ['brightness'] }];
const LAMP = makePart(1, 1, {
  name: 'Lamp',
  matter: {
    form: DIMMABLE, model: 'Lamp', power: null, endpoint: 3, forms, chosen: null,
  },
});
const OTHER = makePart(2, 1, { name: 'Other', matter: { ...LAMP.matter } });

const showCard = (parts: MatterBridgeParts, props: Partial<DevicesCardProps> = {}) => render(
  <DevicesCard parts={parts} exportingDids={new Set()} onOpenInConfigurator={vi.fn()} onExport={vi.fn()} {...props} />,
);

/** Opens the details of a part and its list of forms; the details of that part alone. */
const openForms = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `matter-bridge.buttons.part-details(name=${name})` }));
  const details = screen.getAllByRole('button', { name: 'matter-bridge.buttons.form-change' }).at(-1)
    .closest('.matterBridge-details') as HTMLElement;
  fireEvent.click(within(details).getByRole('button', { name: 'matter-bridge.buttons.form-change' }));
  return details;
};

describe('DevicesCard, the Matter type of a part', () => {
  it('hands the part and the form chosen to the page', () => {
    const onChooseForm = vi.fn();
    showCard(makeParts([LAMP, OTHER]), { onChooseForm });

    fireEvent.click(within(openForms('Other')).getByRole('button', { name: /OnOffLight/ }));

    expect(onChooseForm.mock.calls).toEqual([[OTHER, 'light']]);
  });

  it('marks busy and failed the part they are of, and no other', () => {
    showCard(makeParts([LAMP, OTHER]), {
      onChooseForm: vi.fn(), formingKeys: new Set([LAMP.key]), failedFormKey: LAMP.key,
    });

    const lamp = openForms('Lamp');
    const other = openForms('Other');

    expect(within(lamp).getByRole('button', { name: /OnOffLight/ }).getAttribute('aria-disabled')).toBe('true');
    expect(within(lamp).queryByText('matter-bridge.labels.form-failed')).not.toBeNull();
    expect(within(other).getByRole('button', { name: /OnOffLight/ }).getAttribute('aria-disabled')).toBeNull();
    expect(within(other).queryByText('matter-bridge.labels.form-failed')).toBeNull();
  });
});
