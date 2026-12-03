// @vitest-environment happy-dom
import type { MatterPart } from '@/stores/matter';
import { render } from '@/test/render';
import {
  didOf, keyOf, shortIdOf, tailOf,
} from '../fixtures';
import { PartName } from './device-parts';

const part = (over: Partial<MatterPart> = {}) => ({
  key: keyOf(10, 1), did: didOf(10), pid: 1, tag: shortIdOf(10, 1), name: 'Hall light', type: 'light', zone: null,
  ...over,
} as MatterPart);

const namesIn = (container: HTMLElement) => Array.from(container.querySelectorAll('.matter-rowName'))
  .map((name) => name.textContent);

describe('PartName, the name of a part of a device', () => {
  it('says the name the part was given', () => {
    const { container } = render(<PartName part={part({ name: 'Ceiling' })} />);
    expect(namesIn(container)).toEqual(['Ceiling']);
  });

  it('says no name for a part that is called as its device, only what it is', () => {
    const { container } = render(<PartName part={part({ unnamed: true })} />);
    expect(namesIn(container)).toEqual([]);
    expect(container.querySelector('.matter-rowLine').textContent).toContain('light');
  });

  it('says the name the bridge made after the device for a later part with no name, quieter', () => {
    const card = {
      did: didOf(10), tag: tailOf(10), name: 'Hall', unnamed: false, zone: null, parts: 2, first: false, last: true,
    };
    const device = part({
      pid: 2, tag: shortIdOf(10, 2), name: 'Hall 2', unnamed: false, derived: true, card,
    });
    const { container } = render(<PartName part={device} />);
    expect(namesIn(container)).toEqual(['Hall 2']);
    expect(container.querySelector('.matter-rowName').classList.contains('matter-rowNameDerived')).toBe(true);
  });

  it('says that name in the words of the page for a device with no name', () => {
    const card = {
      did: didOf(10), tag: tailOf(10),
      name: `Device ${tailOf(10)}`, unnamed: true, zone: null, parts: 2, first: false, last: true,
    };
    const device = part({
      pid: 2, tag: shortIdOf(10, 2), name: `Device ${tailOf(10)} 2`, unnamed: false, derived: true, card,
    });
    const { container } = render(<PartName part={device} />);
    expect(namesIn(container)).toEqual(['matter.labels.device-unnamed 2']);
  });
});
