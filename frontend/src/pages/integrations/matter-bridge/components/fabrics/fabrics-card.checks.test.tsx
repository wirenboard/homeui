// @vitest-environment happy-dom
import { NOW } from '@/stores/matter-bridge/fixtures';
import { fireEvent, render, screen } from '@/test/render';
import { makeFabric } from '../../fixtures';
import { FabricsCard } from './fabrics-card';
import type { FabricsCardProps } from './types';

vi.mock('react-i18next', () => import('@/test/mocks/matter-bridge-i18n'));

const FABRICS = [makeFabric(2, 'Aqara'), makeFabric(3, 'Hue'), makeFabric(4, 'Home')];

// The details of every fabric open, in the order of the rows: whether its check is busy, and the refusal it shows.
const checksShown = (props: Partial<FabricsCardProps>) => {
  render(<FabricsCard fabrics={FABRICS} now={NOW} onCheck={vi.fn()} {...props}>{null}</FabricsCard>);
  FABRICS.forEach(({ adminFabricLabel }) => fireEvent.click(screen.getByRole('button', {
    name: `matter-bridge.buttons.fabric-details(label=${adminFabricLabel})`,
  })));
  return {
    busy: screen.getAllByRole('button', { name: 'matter-bridge.buttons.check-link' })
      .map((button) => (button as HTMLButtonElement).disabled),
    refused: screen.queryAllByText(/^refused /).map((line) => line.textContent),
  };
};

describe('FabricsCard', () => {
  it('shows each check that is on its way and each refusal at its own fabric', () => {
    expect(checksShown({ checking: [2, 4], checkRefusals: { 3: 'refused Hue' } }))
      .toEqual({ busy: [true, false, true], refused: ['refused Hue'] });
  });
});
