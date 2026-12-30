// @vitest-environment happy-dom
import type { MatterBridgeMatterTypeLock, MatterBridgePart } from '@/stores/matter-bridge';
import {
  fireEvent, render, screen, within,
} from '@/test/render';
import { makeFabric, makePart } from '../../fixtures';
import { factIn, sectionOf } from '../../test-helpers';
import { PartDetails } from './part-details';
import type { MatterTypeChoiceState } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const PLUG = { id: 0x010a, name: 'OnOffPlugInUnit' };
const LIGHT = { id: 0x0100, name: 'OnOffLight' };
const CHOICES = {
  'switch.relay': [
    {
      id: 'OnOffPlugInUnit', default: true, device_types: [PLUG], label: { ru: 'Розетка', en: 'Plug' },
    },
    {
      id: 'OnOffLight', default: false, device_types: [LIGHT], label: { ru: 'Лампа', en: 'Light' },
    },
  ],
};

const relay = () => makePart(1, 1, {
  configurator_type: 'switch.relay', matter_type: 'OnOffPlugInUnit', has_matter_type_choice: true,
});

const showChoice = (part: MatterBridgePart, over: Partial<MatterTypeChoiceState> = {}) => {
  const matterTypes: MatterTypeChoiceState = {
    choices: CHOICES, locked: null, changingOf: null, refusal: null, onChange: vi.fn(), ...over,
  };
  const fabrics = [makeFabric(1, 'Yandex'), makeFabric(2, 'Aqara')];
  render(<PartDetails part={part} fabrics={fabrics} matterTypes={matterTypes} />);
  return matterTypes.onChange;
};

const EXPOSED = 'matter-bridge.labels.section-exposed';
const CHANGE = 'matter-bridge.buttons.matter-type-change';

const matterTypeFact = () => factIn(sectionOf(EXPOSED), 'matter-bridge.labels.fact-matter-type');
const typeStatus = () => within(sectionOf(EXPOSED)).getByRole('status');
const openList = () => fireEvent.click(screen.getByRole('button', { name: CHANGE }));
const choiceOf = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label}`) });

describe('the Matter type of a part', () => {
  it('shows only the device type of a part with nothing to choose', () => {
    showChoice(makePart(1, 1, { has_matter_type_choice: false }));

    expect(matterTypeFact()).toBe('OnOffPlugInUnit (0x010A)');
    expect(screen.queryByRole('button', { name: CHANGE })).not.toBeInTheDocument();
  });

  it('names the chosen type before the device types of Matter', () => {
    showChoice(relay());

    expect(matterTypeFact()).toMatch(/^Plug, OnOffPlugInUnit \(0x010A\)/);
  });

  it('keeps the list closed until "Change", then shows every type, the chosen one marked', () => {
    showChoice(relay());
    const change = screen.getByRole('button', { name: CHANGE });
    expect(change).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /^Plug/ })).not.toBeInTheDocument();

    openList();

    expect(screen.getByRole('button', { name: 'matter-bridge.buttons.matter-type-collapse' }))
      .toHaveAttribute('aria-expanded', 'true');
    expect(choiceOf('Plug')).toHaveAttribute('aria-current', 'true');
    expect(choiceOf('Light')).not.toHaveAttribute('aria-current');
  });

  it('asks for another type and not for the chosen one', () => {
    const onChange = showChoice(relay());
    openList();

    fireEvent.click(choiceOf('Plug'));
    fireEvent.click(choiceOf('Light'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ key: relay().key }), 'OnOffLight');
  });

  it.each([
    {
      locked: { code: 'paired', fabrics: [1, 2] },
      text: 'matter-bridge.labels.matter-type-locked-paired',
    },
    { locked: { code: 'pairing', fabrics: [] }, text: 'matter-bridge.labels.matter-type-locked-pairing' },
  ] as { locked: MatterBridgeMatterTypeLock; text: string }[])('says why the type stays while $locked.code', ({
    locked, text,
  }) => {
    const onChange = showChoice(relay(), { locked });
    openList();

    fireEvent.click(choiceOf('Light'));

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(choiceOf('Light')).toHaveAttribute('aria-disabled', 'true');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('says the bridge is changing the type while it is', () => {
    const part = relay();
    showChoice(part, { changingOf: part.key });

    expect(typeStatus()).toHaveTextContent('matter-bridge.labels.matter-type-changing');
  });

  it('shows a refusal at the part it was for', () => {
    const part = relay();
    showChoice(part, { refusal: { key: part.key, refusal: { code: 'matter_type_unknown', error: null } } });

    expect(typeStatus()).toHaveTextContent(
      'matter-bridge.labels.refused-matter-type: matter-bridge.labels.refusal-matter_type_unknown',
    );
  });

  it('says a refusal with a code of the network by the words the page has for that code', () => {
    const part = relay();
    showChoice(part, { refusal: { key: part.key, refusal: { code: 'connector_config_unread', error: null } } });

    expect(typeStatus()).toHaveTextContent(
      'matter-bridge.labels.refused-matter-type. matter-bridge.labels.network-connector_config_unread.',
    );
  });

  it('shows no refusal given for another part', () => {
    const refusal = { code: 'matter_type_unknown', error: null };
    showChoice(relay(), { refusal: { key: makePart(2, 1).key, refusal } });

    expect(typeStatus()).toBeEmptyDOMElement();
  });

  it('copies the type of the part, not the button or the list', () => {
    showChoice(relay());
    openList();

    const nocopy = [...document.querySelectorAll('[data-nocopy]')].map((node) => node.textContent);
    expect(nocopy.some((text) => text.includes('Light'))).toBe(true);
    expect(nocopy.some((text) => text.includes('matter-bridge.buttons.matter-type-collapse'))).toBe(true);
  });
});
