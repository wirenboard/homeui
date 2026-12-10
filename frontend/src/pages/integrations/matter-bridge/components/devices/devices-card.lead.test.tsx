// @vitest-environment happy-dom
import type { MatterBridgeDeviceStructure } from '@/stores/matter-bridge';
import { render, screen } from '@/test/render';
import { makePart, makeParts } from '../../fixtures';
import { DevicesCard } from './devices-card';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));
vi.mock('react-responsive', () => ({ useMediaQuery: () => false }));

const LEAD = 'matter-bridge.labels.devices-parts-apart';
// A board of two parts and a sensor alone; and the sensor alone.
const BOARD = { name: 'Board' };
const WITH_A_BOARD = [
  makePart(1, 1, { name: 'Board', device: BOARD }), makePart(1, 2, { name: 'Socket 2', device: BOARD }), makePart(2, 1),
];
const SIMPLE_ONLY = [makePart(2, 1), makePart(3, 1)];

describe('DevicesCard', () => {
  describe('the line over the list that each part goes to Matter apart', () => {
    it.each<{ when: string; parts: typeof SIMPLE_ONLY; structure?: MatterBridgeDeviceStructure; says: boolean }>([
      {
        when: 'a device has several parts, given part by part',
        parts: WITH_A_BOARD, structure: 'part_as_flat_device', says: true,
      },
      {
        when: 'a device has several parts, each under a parent of its own',
        parts: WITH_A_BOARD, structure: 'part_as_nested_device', says: true,
      },
      { when: 'a bridge older than the page says no structure', parts: WITH_A_BOARD, says: true },
      { when: 'every device is of one part', parts: SIMPLE_ONLY, structure: 'part_as_flat_device', says: false },
      {
        when: 'a device of several parts goes to Matter whole',
        parts: WITH_A_BOARD, structure: 'parts_as_composed_device', says: false,
      },
      { when: 'there are no devices', parts: [], structure: 'part_as_flat_device', says: false },
    ])('is $says when $when', ({ parts, structure, says }) => {
      render(<DevicesCard parts={makeParts(parts)} structure={structure} />);

      expect(Boolean(screen.queryByText(LEAD))).toBe(says);
    });
  });
});
